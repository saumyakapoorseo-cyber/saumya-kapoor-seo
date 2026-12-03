import { Router } from "express";
import mongoose from "mongoose";
import { PrivacyRequest } from "../models/PrivacyRequest";

const router = Router();
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Public submissions only. Request processing is handled outside this website.
router.post("/", async (req, res) => {
  const kind = req.body?.kind;
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const details = typeof req.body?.details === "string" ? req.body.details.trim() : "";
  const listingId = req.body?.listingId ? String(req.body.listingId) : "";
  if (!["access", "correction", "erasure"].includes(kind) || !validEmail(email) || email.length > 254 || details.length < 10 || details.length > 3000 || (listingId && !mongoose.isValidObjectId(listingId))) {
    return res.status(400).json({ error: "Provide a valid request type, contact email, details and optional listing reference" });
  }
  const item = await PrivacyRequest.create({ kind, contactEmail: email, details, listingId: listingId || null });
  res.status(201).json({ message: "Your privacy request has been received. The team will verify your authority before taking action.", reference: String(item._id) });
});

export default router;
