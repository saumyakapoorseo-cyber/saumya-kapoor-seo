import { Schema, model, models } from "mongoose";

const MediaAssetSchema = new Schema({
  storageKey: { type: String, required: true, unique: true },
  originalName: { type: String, required: true, maxlength: 180 },
  mimeType: { type: String, enum: ["image/webp"], default: "image/webp" },
  size: { type: Number, required: true, min: 1 },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", default: null },
}, { timestamps: true });

export const MediaAsset = models.MediaAsset || model("MediaAsset", MediaAssetSchema);
