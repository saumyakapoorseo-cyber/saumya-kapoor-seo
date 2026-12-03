import { Schema, model, models } from "mongoose";

const PublicReportSchema = new Schema({
  listingId: { type: Schema.Types.ObjectId, ref: "ProfessionalListing", required: true, index: true },
  kind: { type: String, enum: ["report", "appeal", "takedown"], required: true },
  reason: { type: String, required: true, maxlength: 2000 },
  contactEmail: { type: String, default: "", maxlength: 254 },
}, { timestamps: true, collection: "moderationcases" });

export const ModerationCase = models.ModerationCase || model("ModerationCase", PublicReportSchema);
