import test from "node:test";
import assert from "node:assert/strict";
import { createRecoveryCodes, decryptMfaSecret, encryptMfaSecret, generateBase32Secret, hashRecoveryCode, totpAt, verifyTotp } from "./totp";

test("TOTP matches the RFC 6238 SHA-1 six-digit test vector", () => {
  assert.equal(totpAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59_000), "287082");
});

test("TOTP accepts the current time-step and rejects malformed codes", () => {
  const secret = generateBase32Secret();
  const now = 1_800_000_000_000;
  const token = totpAt(secret, now);
  assert.match(token, /^\d{6}$/);
  assert.equal(verifyTotp(secret, token, now), true);
  assert.equal(verifyTotp(secret, "abcdef", now), false);
});

test("MFA secrets are encrypted with authenticated encryption", () => {
  process.env.MFA_ENCRYPTION_KEY = "11".repeat(32);
  const secret = generateBase32Secret();
  const encrypted = encryptMfaSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptMfaSecret(encrypted), secret);
  assert.throws(() => decryptMfaSecret(`${encrypted.slice(0, -2)}xx`));
});

test("recovery codes are unique, formatted and hashed consistently", () => {
  const codes = createRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  assert.ok(codes.every(code => /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(code)));
  assert.equal(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[0].replace(/-/g, "")));
});
