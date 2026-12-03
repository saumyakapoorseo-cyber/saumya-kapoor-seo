import { Schema, model, models } from "mongoose";

const ProfileReviewSchema = new Schema({
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", required: true, index: true },
  reviewerName: { type: String, trim: true, default: "Guest", maxlength: 60 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  reviewText: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
}, { timestamps: true });

ProfileReviewSchema.index({ listingId: 1, createdAt: -1 });
export const ProfileReview = models.ProfileReview || model("ProfileReview", ProfileReviewSchema);
