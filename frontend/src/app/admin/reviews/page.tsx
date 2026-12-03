"use client";

import { AdminSidebar } from "@/components/admin-sidebar";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
type Review = { _id: string; reviewerName: string; rating: number; reviewText: string; createdAt: string; status: string; listingId?: { displayName: string; slug: string } | null };

export default function AdminReviewsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Review[]>([]);
  const [status, setStatus] = useState("pending_review");
  const [role, setRole] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const me = await fetch(`${API}/auth/me`, { credentials: "include" });
    if (me.status === 401) { router.replace("/admin/login"); return; }
    if (me.ok) setRole((await me.json()).user.role);
    const response = await fetch(`${API}/admin/reviews?status=${status}`, { credentials: "include" });
    if (response.status === 401) { router.replace("/admin/login"); return; }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load reviews");
    setItems(data.items || []);
  }, [router, status]);

  useEffect(() => { void load().catch(error => setNotice(error instanceof Error ? error.message : "Could not load reviews")); }, [load]);

  async function review(item: Review, next: "approved" | "rejected") {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`${API}/admin/reviews/${item._id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update review");
      setNotice(`Review ${next}.`);
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update review"); }
    finally { setBusy(false); }
  }

  return <div className="admin-layout">
    <AdminSidebar active="reviews" />
    <main className="admin-main">
      <div className="eyebrow">Trust &amp; safety</div><h1>Profile reviews</h1>
      <p className="muted">Review submitted star ratings and feedback before they appear on a public profile.</p>
      <div className="listing-toolbar"><select aria-label="Review status" value={status} onChange={event => setStatus(event.target.value)}><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div>
      {notice && <p role="status" className="muted">{notice}</p>}
      <div className="admin-review-list">{items.map(item => <article className="tile admin-review-card" key={item._id}>
        <div className="review-item-heading"><strong>{item.reviewerName}</strong><span className="review-stars" aria-label={`${item.rating} out of 5 stars`}>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</span></div>
        <p className="muted">Profile: {item.listingId ? <a href={`/profiles/${item.listingId.slug}`} target="_blank" rel="noreferrer">{item.listingId.displayName}</a> : "Unavailable"} · {new Date(item.createdAt).toLocaleString()}</p>
        <p>{item.reviewText}</p>
        {status === "pending_review" && role !== "editor" && <div className="media-actions"><button className="btn" disabled={busy} onClick={() => review(item, "approved")}>Approve</button><button className="btn btn-outline" disabled={busy} onClick={() => review(item, "rejected")}>Reject</button></div>}
      </article>)}</div>
      {!items.length && <p className="empty-state">No reviews in this queue.</p>}
    </main>
  </div>;
}
