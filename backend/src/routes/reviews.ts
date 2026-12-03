import { Router } from "express";
import mongoose from "mongoose";
import { ProfileReview } from "../models/ProfileReview";
import { ProfessionalListing } from "../models/ProfessionalListing";
import { requireRole } from "../middleware/requireRole";
import { audit } from "../utils/audit";

const router = Router();
const statuses = ["pending_review", "approved", "rejected"] as const;

router.get("/", requireRole("editor"), async (req, res) => {
  const status = typeof req.query.status === "string" && statuses.includes(req.query.status as any) ? req.query.status : "pending_review";
  const items = await ProfileReview.find({ status }).populate("listingId", "displayName slug").sort({ createdAt: 1 }).limit(100).lean();
  res.json({ items });
});

router.patch("/:id", requireRole("admin"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid review ID" });
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "Choose approved or rejected" });
  const review = await ProfileReview.findById(req.params.id);
  if (!review) return res.status(404).json({ error: "Review not found" });
  review.status = status;
  review.reviewedBy = res.locals.adminUser._id;
  review.reviewedAt = new Date();
  await review.save();
  await audit(req, res, `profile_review.${status}`, "profile_review", String(review._id));
  res.json({ review: { id: String(review._id), status: review.status } });
});

router.get("/count/pending", requireRole("editor"), async (_req, res) => {
  const count = await ProfileReview.countDocuments({ status: "pending_review" });
  res.json({ count });
});

export default router;
