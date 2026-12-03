"use client";
import Image from "next/image";
import Link from "next/link";
import { AdminSidebar } from "@/components/admin-sidebar";
import { ChangeEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
type Asset = { _id: string; originalName: string; size: number; width: number; height: number; status: string; createdAt: string; rejectionReason?: string };

export default function AdminGalleryPage() {
  const router = useRouter();
  const [items, setItems] = useState<Asset[]>([]);
  const [status, setStatus] = useState("pending_review");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    const response = await fetch(`${API}/admin/media/gallery?status=${status}`, { credentials: "include" });
    if (response.status === 401) { router.replace("/admin/login"); return; }
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Unable to load gallery photos");
    setItems(data.items || []);
  }, [router, status]);
  useEffect(() => {
    fetch(`${API}/auth/me`, { credentials: "include" }).then(response => { if (!response.ok) router.replace("/admin/login"); }).catch(() => router.replace("/admin/login"));
  }, [router]);
  useEffect(() => { load().catch(error => setNotice(error.message)); }, [load]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    setBusy(true); setNotice("");
    try {
      for (const file of files) {
        const form = new FormData(); form.append("image", file); form.append("gallery", "true");
        const response = await fetch(`${API}/admin/media/upload`, { method: "POST", credentials: "include", body: form });
        const data = await response.json();
        if (!response.ok) throw Error(data.error || `Could not upload ${file.name}`);
      }
      setNotice(`${files.length} photo${files.length === 1 ? "" : "s"} uploaded and awaiting review.`);
      if (status !== "pending_review") setStatus("pending_review"); else await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Upload failed"); await load().catch(() => undefined); }
    finally { setBusy(false); }
  }

  return <div className="admin-layout"><AdminSidebar active="gallery" /><main className="admin-main">
    <div className="eyebrow">Site content</div><h1 style={{ fontFamily: "'Lora',serif", fontSize: 38, margin: "8px 0" }}>Site gallery</h1>
    <p className="muted">Upload photos for the public Gallery page. Only these dedicated gallery uploads appear there, and they become public after approval in Media review.</p>
    <label className="btn gallery-upload-button">{busy ? "Uploading…" : "Upload gallery photos"}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={upload} /></label>
    <p className="muted">JPEG, PNG, or WebP · up to 4 MB each.</p>
    <div className="listing-toolbar"><select aria-label="Gallery upload status" value={status} onChange={event => setStatus(event.target.value)}><option value="pending_review">Awaiting review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select><Link className="text-link" href="/admin/media">Open media review →</Link></div>
    {notice && <p role="status" className="muted">{notice}</p>}
    <div className="media-grid">{items.map(item => <article className="media-card" key={item._id}>
      <div className="media-preview"><Image src={`${API}/admin/media/${item._id}/preview`} alt={`${item.originalName} preview`} width={800} height={600} unoptimized /></div>
      <h2>{item.originalName}</h2><p className="muted">{item.status.replace("_", " ")}</p>
      <p className="muted">{item.width} × {item.height} · {(item.size / 1024).toFixed(0)} KB</p>
      {item.rejectionReason && <p className="muted">Reason: {item.rejectionReason}</p>}
    </article>)}</div>
    {!items.length && <p className="muted">No gallery photos in this status.</p>}
  </main></div>;
}
