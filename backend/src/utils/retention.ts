import { MediaAsset } from "../models/MediaAsset";
import { AuditEvent } from "../models/AuditEvent";
import { deleteMedia } from "./media-storage";

const days = Math.max(30, Number(process.env.REJECTED_MEDIA_RETENTION_DAYS || 90));
let running = false;

/** Purges only rejected media older than the configured retention period. */
export async function runRetentionSweep() {
  if (running) return;
  running = true;
  try {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const expired = await MediaAsset.find({ status: "rejected", updatedAt: { $lt: cutoff } }).select("_id storageKey listingId").limit(500).lean() as unknown as Array<{_id: any; storageKey: string; listingId?: any}>;
    if (!expired.length) return;
    const ids = expired.map(item => String(item._id));
    await Promise.all(expired.map(item => deleteMedia(item.storageKey)));
    await MediaAsset.deleteMany({ _id: { $in: expired.map(item => item._id) }, status: "rejected", updatedAt: { $lt: cutoff } });
    const refs = ids.map(id => `/api/media/${id}`);
    await import("../models/ProfessionalListing").then(({ ProfessionalListing }) => ProfessionalListing.updateMany({}, { $pull: { portfolioMedia: { $in: refs } } }));
    await AuditEvent.create({ actorEmail: "system", action: "retention.rejected_media_purged", entityType: "media", entityId: "batch", details: { count: expired.length, retentionDays: days, cutoff } });
  } finally { running = false; }
}

