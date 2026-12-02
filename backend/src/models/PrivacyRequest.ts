import { Schema, model, models } from "mongoose";

const PrivacyRequestSchema = new Schema({
  kind: { type: String, enum: ["access", "correction", "erasure"], required: true, index: true },
  contactEmail: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", default: null, index: true },
  details: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ["submitted", "verifying", "approved", "rejected", "completed"], default: "submitted", index: true },
  identityVerified: { type: Boolean, default: false },
  verificationNote: { type: String, default: "", maxlength: 1000 },
  resolution: { type: String, default: "", maxlength: 2000 },
  handledBy: { type: Schema.Types.ObjectId, ref: "AdminUser", default: null },
  completedAt: { type: Date, default: null }
}, { timestamps: true });
PrivacyRequestSchema.index({ status: 1, createdAt: -1 });
export const PrivacyRequest = models.PrivacyRequest || model("PrivacyRequest", PrivacyRequestSchema);
