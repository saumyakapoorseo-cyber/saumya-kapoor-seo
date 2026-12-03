import { Schema, model, models } from "mongoose";

const ProfessionalListingSchema = new Schema({
  displayName: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  locationId: { type: Schema.Types.ObjectId, ref: "Location", required: true },
  publicBio: { type: String, required: true, maxlength: 3000 },
  languages: [{ type: String, trim: true, maxlength: 40 }],
  orientation: { type: String, trim: true, maxlength: 80, default: "" },
  height: { type: String, trim: true, maxlength: 40, default: "" },
  ethnicity: { type: String, trim: true, maxlength: 80, default: "" },
  bust: { type: String, trim: true, maxlength: 60, default: "" },
  shaved: { type: String, trim: true, maxlength: 40, default: "" },
  smokes: { type: String, trim: true, maxlength: 40, default: "" },
  hairColor: { type: String, trim: true, maxlength: 60, default: "" },
  nationality: { type: String, trim: true, maxlength: 80, default: "" },
  gender: { type: String, trim: true, maxlength: 60, default: "" },
  portfolioMedia: [{ type: String }],
  age: { type: Number, min: 18, max: 100, default: null },
  publicPhone: { type: String, trim: true, maxlength: 20, default: "" },
  Duration: { type: String, trim: true, maxlength: 40, default: "" },
  Incall: { type: String, trim: true, maxlength: 40, default: "" },
  Outcall: { type: String, trim: true, maxlength: 40, default: "" },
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
