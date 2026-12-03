import { Router } from "express";
import mongoose from "mongoose";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { ModerationCase } from "../models/ModerationCase";

const router = Router();

router.post("/", async (req, res) => {
  const listingId = String(req.body?.listingId || "");
  const kind = req.body?.kind;
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!mongoose.isValidObjectId(listingId) || !( ["report", "appeal", "takedown"] as string[]).includes(kind) || reason.length < 10 || reason.length > 2000 || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return res.status(400).json({ error: "Provide a valid case type, listing, reason and optional contact email" });
  }
  const listing = await ProfessionalListing.findById(listingId).select("_id");
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  const item = await ModerationCase.create({ listingId, kind, reason, contactEmail: email });
  res.status(201).json({ case: { id: String(item._id) } });
});

export default router;
