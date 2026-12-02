import { Schema, model, models } from "mongoose";

const ProfessionalListingSchema = new Schema({
  displayName: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  locationId: { type: Schema.Types.ObjectId, ref: "Location", required: true },
  publicBio: { type: String, required: true, maxlength: 3000 },
  portfolioMedia: [{ type: String }],
  adultEligibilityChecked: { type: Boolean, default: false },
  consentConfirmed: { type: Boolean, default: false },
  moderationStatus: {
    type: String,
    enum: ["draft", "pending_review", "approved", "rejected", "suspended"],
    default: "draft"
  },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });

export const ProfessionalListing =
  models.ProfessionalListing || model("ProfessionalListing", ProfessionalListingSchema);
