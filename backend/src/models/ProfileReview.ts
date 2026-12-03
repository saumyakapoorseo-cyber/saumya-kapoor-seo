import { Schema, model, models } from "mongoose";

const ProfileReviewSchema = new Schema({
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", required: true, index: true },
  reviewerName: { type: String, trim: true, default: "Guest", maxlength: 60 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  reviewText: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
  status: { type: String, enum: ["pending_review", "approved", "rejected"], default: "pending_review", index: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "AdminUser", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

ProfileReviewSchema.index({ listingId: 1, status: 1, createdAt: -1 });
export const ProfileReview = models.ProfileReview || model("ProfileReview", ProfileReviewSchema);
