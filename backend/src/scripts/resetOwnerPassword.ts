import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { AdminUser } from "../models/AdminUser";
import { connectDatabase } from "../config/database";

function readHidden(prompt: string): Promise<string> {
  const input = process.stdin;
  if (!input.isTTY || !input.setRawMode) {
    return Promise.reject(new Error("Run this command in an interactive terminal."));
  }

  return new Promise((resolve, reject) => {
    let value = "";
    process.stdout.write(prompt);
    input.setRawMode(true);
    input.resume();

    const finish = (error?: Error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk: Buffer | string) => {
      for (const character of chunk.toString()) {
        if (character === "\u0003") return finish(new Error("Cancelled."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") value = value.slice(0, -1);
        else if (character >= " ") value += character;
      }
    };

    input.on("data", onData);
  });
}

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set ADMIN_EMAIL in backend/.env to the owner account to reset.");

  await connectDatabase();
  const owner = await AdminUser.findOne({ email, role: "owner", isActive: true }).select("+passwordHash");
  if (!owner) throw new Error("No active owner matches ADMIN_EMAIL. No password was changed.");

  const password = await readHidden("New owner password (14–200 characters): ");
  if (password.length < 14 || password.length > 200) {
    throw new Error("Password must be between 14 and 200 characters. No password was changed.");
  }
  const confirmation = await readHidden("Re-enter new owner password: ");
  if (password !== confirmation) throw new Error("Passwords did not match. No password was changed.");

  owner.passwordHash = await bcrypt.hash(password, 12);
  await owner.save();
  console.log("Owner password updated. Sign in with the configured ADMIN_EMAIL and your new password.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Password reset failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => undefined);
  });
