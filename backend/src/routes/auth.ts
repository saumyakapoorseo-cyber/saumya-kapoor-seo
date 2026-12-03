import { Router } from "express";
import bcrypt from "bcryptjs";
import { AdminUser } from "../models/AdminUser";
import { requireAdmin } from "../middleware/requireAdmin";
import { audit } from "../utils/audit";
import { createRecoveryCodes, decryptMfaSecret, encryptMfaSecret, generateBase32Secret, hashRecoveryCode, verifyTotp } from "../utils/totp";

const router = Router();
const appName = "Saumya Kapoor Admin";
function safeUser(user: any) { return { id: String(user._id), email: user.email, role: user.role, mfaEnabled: Boolean(user.mfaEnabled) }; }

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password || email.length > 254 || password.length > 200) return res.status(400).json({ error: "Enter a valid email and password" });
    const user = await AdminUser.findOne({ email, isActive: true }).select("+passwordHash +mfaSecret +recoveryCodeHashes");
    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !valid) return res.status(401).json({ error: "Invalid email or password" });
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate(error => error ? reject(error) : resolve());
    });
    if (user.mfaEnabled) {
      req.session.pendingMfaUserId = String(user._id);
      req.session.pendingMfaStartedAt = Date.now();
      await new Promise<void>((resolve, reject) => {
        req.session.save(error => error ? reject(error) : resolve());
      });
      return res.json({ mfaRequired: true });
    }
    req.session.adminUserId = String(user._id);
    user.lastLoginAt = new Date();
    await user.save();
    await new Promise<void>((resolve, reject) => {
      req.session.save(error => error ? reject(error) : resolve());
    });
    return res.json({ user: safeUser(user) });
  } catch (error) {
    console.error("Admin login failed", error);
    return res.status(500).json({ error: "Login failed" });
  }
});

router.post("/mfa/verify", async (req, res) => {
  try {
    const pendingId = req.session.pendingMfaUserId;
    const startedAt = req.session.pendingMfaStartedAt || 0;
    const token = String(req.body?.code || "").trim();
    if (!pendingId || !startedAt || Date.now() - startedAt > 5 * 60 * 1000) { delete req.session.pendingMfaUserId; delete req.session.pendingMfaStartedAt; return res.status(401).json({ error: "MFA challenge expired. Sign in again." }); }
    const user = await AdminUser.findOne({ _id: pendingId, isActive: true }).select("+mfaSecret +recoveryCodeHashes");
    if (!user || !user.mfaEnabled || !user.mfaSecret) return res.status(401).json({ error: "MFA challenge is no longer valid" });
    let valid = verifyTotp(decryptMfaSecret(user.mfaSecret), token);
    if (!valid && token.length >= 8) {
      const digest = hashRecoveryCode(token);
      const index = user.recoveryCodeHashes.findIndex((saved: string) => saved === digest);
      if (index >= 0) { user.recoveryCodeHashes.splice(index, 1); valid = true; await user.save(); }
    }
    if (!valid) return res.status(401).json({ error: "Invalid authentication code" });
    req.session.adminUserId = String(user._id); delete req.session.pendingMfaUserId; delete req.session.pendingMfaStartedAt;
    user.lastLoginAt = new Date(); await user.save();
    req.session.save(err => err ? res.status(500).json({ error: "Could not save session" }) : res.json({ user: safeUser(user), recoveryCodesRemaining: user.recoveryCodeHashes.length }));
  } catch { return res.status(500).json({ error: "MFA verification failed" }); }
});

router.post("/mfa/setup", requireAdmin, async (req, res) => {
  try {
    const password = String(req.body?.password || "");
    const user = await AdminUser.findById(res.locals.adminUser._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Confirm your password to set up MFA" });
    if (user.mfaEnabled) return res.status(409).json({ error: "MFA is already enabled. Disable it before enrolling again." });
    const secret = generateBase32Secret();
    req.session.pendingMfaSecret = encryptMfaSecret(secret);
    req.session.save(err => {
      if (err) return res.status(500).json({ error: "Could not save MFA setup" });
      const label = encodeURIComponent(`${appName}:${user.email}`);
      const issuer = encodeURIComponent(appName);
      res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`, message: "Add this account to an authenticator app, then confirm with its current six-digit code. The secret is shown only during setup." });
    });
  } catch { return res.status(500).json({ error: "Could not start MFA setup" }); }
});

router.post("/mfa/confirm", requireAdmin, async (req, res) => {
  try {
    const encryptedSecret = req.session.pendingMfaSecret;
    const secret = encryptedSecret ? decryptMfaSecret(encryptedSecret) : undefined;
    const code = String(req.body?.code || "").trim();
    if (!secret) return res.status(400).json({ error: "Start MFA setup first" });
    if (!verifyTotp(secret, code)) return res.status(400).json({ error: "That authentication code is not valid" });
    const recoveryCodes = createRecoveryCodes();
    const user = await AdminUser.findById(res.locals.adminUser._id).select("+recoveryCodeHashes");
    if (!user || user.mfaEnabled) return res.status(409).json({ error: "MFA setup is no longer valid" });
    user.mfaSecret = encryptMfaSecret(secret); user.mfaEnabled = true; user.recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
    await user.save(); delete req.session.pendingMfaSecret;
    await audit(req, res, "mfa_enabled", "admin_user", String(user._id));
    req.session.save(err => err ? res.status(500).json({ error: "MFA enabled but session update failed" }) : res.json({ enabled: true, recoveryCodes, warning: "Save these recovery codes securely. They are shown once and cannot be retrieved later." }));
  } catch { return res.status(500).json({ error: "Could not enable MFA" }); }
});

router.post("/mfa/disable", requireAdmin, async (req, res) => {
  try {
    const password = String(req.body?.password || ""); const code = String(req.body?.code || "").trim();
    const user = await AdminUser.findById(res.locals.adminUser._id).select("+passwordHash +mfaSecret +recoveryCodeHashes");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Password confirmation failed" });
    if (!user.mfaEnabled || !user.mfaSecret || !verifyTotp(decryptMfaSecret(user.mfaSecret), code)) return res.status(401).json({ error: "A valid current authenticator code is required to disable MFA" });
    user.mfaEnabled = false; user.mfaSecret = undefined; user.pendingMfaSecret = undefined; user.recoveryCodeHashes = [];
    await user.save(); await audit(req, res, "mfa_disabled", "admin_user", String(user._id));
    res.json({ enabled: false });
  } catch { return res.status(500).json({ error: "Could not disable MFA" }); }
});

router.post("/logout", (req, res) => req.session.destroy(err => {
  if (err) return res.status(500).json({ error: "Could not end session" });
  res.clearCookie("sk_admin", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" }); res.json({ ok: true });
}));
router.get("/me", requireAdmin, (_req, res) => { const u = res.locals.adminUser; res.json({ user: safeUser(u) }); });

router.post("/password/change", requireAdmin, async (req, res) => {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");
  if (newPassword.length < 14 || newPassword.length > 200) return res.status(400).json({ error: "New password must be 14–200 characters" });
  const user = await AdminUser.findById(res.locals.adminUser._id).select("+passwordHash");
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) return res.status(401).json({ error: "Current password is incorrect" });
  if (await bcrypt.compare(newPassword, user.passwordHash)) return res.status(400).json({ error: "Choose a password different from your current password" });
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  await audit(req, res, "admin.password_changed", "admin_user", String(user._id));
  res.json({ ok: true, message: "Password changed successfully." });
});

export default router;
