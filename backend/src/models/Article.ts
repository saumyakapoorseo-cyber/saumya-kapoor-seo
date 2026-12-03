import { Schema, model, models } from "mongoose";

const ArticleSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  excerpt: { type: String, default: "", maxlength: 320 },
  body: { type: String, required: true, maxlength: 30000 },
  publishedAt: { type: Date, default: Date.now },
}, { timestamps: true });

ArticleSchema.index({ publishedAt: -1 });
export const Article = models.Article || model("Article", ArticleSchema);
