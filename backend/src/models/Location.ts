import { Schema, model, models } from "mongoose";
const LocationSchema = new Schema({
  city: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  state: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  country: { type: String, required: true, trim: true, minlength: 2, maxlength: 80, default: "India" },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });
LocationSchema.index({ isActive: 1, country: 1, state: 1, city: 1 });
export const Location = models.Location || model("Location", LocationSchema);
