import { Schema, model, models } from "mongoose";

const VideoSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, trim: true, default: "", maxlength: 400 },
  source: { type: String, enum: ["youtube", "upload"], default: "youtube", required: true },
  videoId: { type: String, match: /^[A-Za-z0-9_-]{11}$/, default: undefined },
  storageKey: { type: String, default: "" },
  mimeType: { type: String, enum: ["video/mp4", "video/webm", "video/quicktime", "video/ogg"], default: "" },
  size: { type: Number, default: 0 },
  status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
  publishedAt: { type: Date, default: null },
  authorId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
}, { timestamps: true });

VideoSchema.index({ status: 1, publishedAt: -1 });
export const Video = models.Video || model("Video", VideoSchema);
