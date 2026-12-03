import { Schema, model, models } from "mongoose";

const MediaAssetSchema = new Schema({
  storageKey: { type: String, required: true, unique: true },
  originalName: { type: String, required: true, maxlength: 180 },
  mimeType: { type: String, enum: ["image/webp"], default: "image/webp" },
  size: { type: Number, required: true, min: 1 },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", default: null },
  galleryVisible: { type: Boolean, default: false, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
  status: { type: String, enum: ["pending_review", "approved", "rejected"], default: "pending_review", index: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "AdminUser", default: null },
  reviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, maxlength: 500, default: "" }
}, { timestamps: true });

export const MediaAsset = models.MediaAsset || model("MediaAsset", MediaAssetSchema);
