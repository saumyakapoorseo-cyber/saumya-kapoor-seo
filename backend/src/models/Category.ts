import { Schema, model, models } from "mongoose";
const CategorySchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 90 },
  description: { type: String, default: "", maxlength: 500 },
  isActive: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0, min: 0, max: 10000 }
}, { timestamps: true });
CategorySchema.index({ isActive: 1, sortOrder: 1, name: 1 });
export const Category = models.Category || model("Category", CategorySchema);
