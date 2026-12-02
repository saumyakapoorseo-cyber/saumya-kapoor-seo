"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
type Asset = { _id: string; originalName: string; size: number; width: number; height: number; status: string; createdAt: string; url: string; listingId?: { displayName: string; slug: string } | null; rejectionReason?: string };

export default function MediaReviewPage() {
  const router = useRouter();
  const [items, setItems] = useState<Asset[]>([]);
  const [status, setStatus] = useState("pending_review");
  const [role, setRole] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(`${API}/admin/media/review?status=${status}`, { credentials: "include" });
    if (response.status === 401) { router.replace("/admin/login"); return; }
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Unable to load media");
    setItems(data.items || []);
  }, [router, status]);

  useEffect(() => {
    fetch(`${API}/auth/me`, { credentials: "include" })
      .then(async response => { if (!response.ok) { router.replace("/admin/login"); return; } setRole((await response.json()).user.role); })
      .catch(() => router.replace("/admin/login"));
  }, [router]);
  useEffect(() => { load().catch(error => setNotice(error.message)); }, [load]);

  async function upload() {
    if (!file) return;
    setBusy(true); setNotice("");
    try {
      const body = new FormData(); body.append("image", file);
      const response = await fetch(`${API}/admin/media/upload`, { method: "POST", credentials: "include", body });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Upload failed");
      setFile(null); setNotice("Image uploaded and queued for moderation."); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Upload failed"); }
    finally { setBusy(false); }
  }

  async function review(item: Asset, next: "approved" | "rejected") {
    const reason = next === "rejected" ? window.prompt("Reason for rejection (required):")?.trim() : "";
    if (next === "rejected" && !reason) return;
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`${API}/admin/media/${item._id}/review`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next, reason }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Review failed");
      setNotice(`Image ${next}.`); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Review failed"); }
    finally { setBusy(false); }
  }

  return <div className="admin-layout">
    <aside className="sidebar"><a className="brand" href="/">SAUMYA KAPOOR</a><a className="side-link" href="/admin">Overview</a><a className="side-link" href="/admin/listings">Listings</a><a className="side-link" href="/admin/content">Articles</a><a className="side-link" href="/admin/moderation">Moderation</a><a className="side-link active" href="/admin/media">Media review</a></aside>
    <main className="admin-main">
      <div className="eyebrow">Trust &amp; safety</div><h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 38, margin: "8px 0" }}>Image moderation</h1>
      <p className="muted">Uploaded images are private until an administrator approves them. Approved listing photos appear on that profile and its directory cards.</p>
      <form className="listing-form" onSubmit={event => { event.preventDefault(); void upload(); }}>
        <label>Upload image (JPEG, PNG or WebP; maximum 4 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] || null)} /></label>
        <button className="btn" disabled={!file || busy}>{busy ? "Uploading…" : "Upload for review"}</button>
      </form>
      <div className="listing-toolbar"><select aria-label="Media review status" value={status} onChange={event => setStatus(event.target.value)}><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div>
      {notice && <p role="status" className="muted">{notice}</p>}
      <div className="media-grid">{items.map(item => <article className="media-card" key={item._id}>
        <div className="media-preview"><Image src={`${API}/admin/media/${item._id}/preview`} alt={`${item.originalName} preview`} width={800} height={600} unoptimized /></div>
        <h2>{item.originalName}</h2><p className="muted">Listing: {item.listingId?.displayName || "Not linked"}</p>
        <p className="muted">{item.width} × {item.height} · {(item.size / 1024).toFixed(0)} KB</p><p className="muted">Uploaded {new Date(item.createdAt).toLocaleString()}</p>
        {item.rejectionReason && <p className="muted">Reason: {item.rejectionReason}</p>}
        {role !== "editor" && status === "pending_review" && <div className="media-actions"><button type="button" className="btn" disabled={busy} onClick={() => review(item, "approved")}>Approve</button><button type="button" className="btn btn-outline" disabled={busy} onClick={() => review(item, "rejected")}>Reject</button></div>}
      </article>)}</div>
      {!items.length && <p className="muted">No images in this queue.</p>}
    </main>
  </div>;
}
