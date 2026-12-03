import { Router } from "express";
import mongoose from "mongoose";
import { MediaAsset } from "../models/MediaAsset";
import { readMedia } from "../utils/media-storage";

export const mediaDeliveryRouter = Router();

mediaDeliveryRouter.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
  const asset = await MediaAsset.findOne({ _id: req.params.id, status: "approved" }).select("storageKey").lean() as { storageKey: string } | null;
  if (!asset) return res.status(404).end();
  try {
    const bytes = await readMedia(asset.storageKey);
    if (!bytes) return res.status(404).end();
    res.set({ "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600, s-maxage=86400", "Content-Disposition": "inline" });
    res.send(bytes);
  } catch (error) {
    console.error("Media delivery failed", error);
    res.status(404).end();
  }
});
