import { createHmac, randomBytes, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from "node:crypto";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function generateBase32Secret(bytes = 20): string {
  const input = randomBytes(bytes);
  let bits = 0, value = 0, output = "";
  for (const byte of input) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { output += BASE32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) output += BASE32[(value << (5 - bits)) & 31];
  return output;
}
function decodeBase32(value: string): Buffer {
  const clean = value.toUpperCase().replace(/=+$/g, "").replace(/\s/g, "");
  let bits = 0, accumulator = 0; const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) throw new Error("Invalid base32 secret");
    accumulator = (accumulator << 5) | index; bits += 5;
    if (bits >= 8) { bytes.push((accumulator >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}
export function totpAt(secret: string, timeMs = Date.now()): string {
  const counter = BigInt(Math.floor(timeMs / 30000));
  const message = Buffer.alloc(8); message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", decodeBase32(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = ((digest[offset] & 127) << 24) | ((digest[offset + 1] & 255) << 16) | ((digest[offset + 2] & 255) << 8) | (digest[offset + 3] & 255);
  return String(binary % 1_000_000).padStart(6, "0");
}
export function verifyTotp(secret: string, token: string, timeMs = Date.now()): boolean {
  if (!/^\d{6}$/.test(token)) return false;
  try {
    for (const drift of [-1, 0, 1]) {
      const expected = Buffer.from(totpAt(secret, timeMs + drift * 30000));
      const supplied = Buffer.from(token);
      if (expected.length === supplied.length && timingSafeEqual(expected, supplied)) return true;
    }
  } catch { return false; }
  return false;
}
export function createRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(8).toString("hex").toUpperCase();
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12)}`;
  });
}
export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.replace(/[^a-f0-9]/gi, "").toUpperCase()).digest("hex");
}

function encryptionKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(raw)) throw new Error("MFA_ENCRYPTION_KEY must be a 64-character hexadecimal key");
  return Buffer.from(raw, "hex");
}
export function encryptMfaSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${ciphertext.toString("base64url")}`;
}
export function decryptMfaSecret(value: string): string {
  const [version, ivText, tagText, dataText] = value.split(":");
  if (version !== "v1" || !ivText || !tagText || !dataText) throw new Error("Invalid encrypted MFA secret");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataText, "base64url")), decipher.final()]).toString("utf8");
}
