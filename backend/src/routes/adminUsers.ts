import { Router } from "express";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { AdminUser } from "../models/AdminUser";
import { requireRole } from "../middleware/requireRole";

const router = Router();
router.use(requireRole("owner"));
const allowedRoles = ["admin", "editor"] as const;

router.get("/", async (_req, res) => {
  const users = await AdminUser.find().select("email role isActive lastLoginAt createdAt").sort({ createdAt: -1 }).lean();
  res.json({ users: users.map((u: any) => ({ id: String(u._id), email: u.email, role: u.role, isActive: u.isActive, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt })) });
});

router.post("/", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "editor");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: "Enter a valid email address" });
  if (password.length < 14 || password.length > 200) return res.status(400).json({ error: "Password must be at least 14 characters" });
  if (!(allowedRoles as readonly string[]).includes(role)) return res.status(400).json({ error: "New accounts can only be admin or editor" });
  if (await AdminUser.exists({ email })) return res.status(409).json({ error: "An account with this email already exists" });
  const user = await AdminUser.create({ email, passwordHash: await bcrypt.hash(password, 12), role });
  res.status(201).json({ user: { id: String(user._id), email: user.email, role: user.role, isActive: user.isActive } });
});

router.patch("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid account ID" });
  const target = await AdminUser.findById(req.params.id);
  if (!target) return res.status(404).json({ error: "Account not found" });
  if (target.role === "owner") return res.status(403).json({ error: "Owner accounts cannot be changed here" });
  const updates: Record<string, unknown> = {};
  if (typeof req.body?.isActive === "boolean") updates.isActive = req.body.isActive;
  if (typeof req.body?.role === "string") {
    if (!(allowedRoles as readonly string[]).includes(req.body.role)) return res.status(400).json({ error: "Role must be admin or editor" });
    updates.role = req.body.role;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "No valid account changes supplied" });
  Object.assign(target, updates);
  await target.save();
  res.json({ user: { id: String(target._id), email: target.email, role: target.role, isActive: target.isActive } });
});

export default router;
