import { Schema, model, models } from "mongoose";

const PrivacyRequestSchema = new Schema({
  kind: { type: String, enum: ["access", "correction", "erasure"], required: true, index: true },
  contactEmail: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", default: null, index: true },
  details: { type: String, required: true, maxlength: 3000 },
}, { timestamps: true });

export const PrivacyRequest = models.PrivacyRequest || model("PrivacyRequest", PrivacyRequestSchema);
