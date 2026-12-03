"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
const MAX_IMAGES = 12;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Listing = { _id: string; displayName: string; slug: string; moderationStatus: string; createdAt: string };
type Taxon = { _id: string; name?: string; city?: string; state?: string; isActive?: boolean };
type RetryUpload = { listingId: string; displayName: string; files: File[] };

async function uploadListingImages(listingId: string, files: File[]) {
  const failed: File[] = [];
  let uploaded = 0;
  for (const file of files) {
    const data = new FormData();
    data.append("image", file);
    data.append("listingId", listingId);
    try {
      const response = await fetch(`${API}/admin/media/upload`, { method: "POST", credentials: "include", body: data });
      if (!response.ok) throw new Error("Upload failed");
      uploaded += 1;
    } catch {
      failed.push(file);
    }
  }
  return { uploaded, failed };
}

export default function ListingsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Listing[]>([]);
  const [categories, setCategories] = useState<Taxon[]>([]);
  const [locations, setLocations] = useState<Taxon[]>([]);
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<File[]>([]);
  const [retryUpload, setRetryUpload] = useState<RetryUpload | null>(null);
  const [form, setForm] = useState({ displayName: "", publicBio: "", categoryId: "", locationId: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = `?page=${page}&limit=20${status === "all" ? "" : `&status=${encodeURIComponent(status)}`}`;
      const response = await fetch(`${API}/admin/listings${query}`, { credentials: "include" });
      if (response.status === 401) { router.replace("/admin/login"); return; }
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to load listings");
      setItems(data.items || []);
      setPages(data.pagination?.pages || 1);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to load listings");
    } finally {
      setLoading(false);
    }
  }, [status, page, router]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    (async () => {
      const me = await fetch(`${API}/auth/me`, { credentials: "include" });
      if (!me.ok) { router.replace("/admin/login"); return; }
      setRole((await me.json()).user.role);
      const [categoryResponse, locationResponse] = await Promise.all([
        fetch(`${API}/categories`, { credentials: "include" }),
        fetch(`${API}/locations`, { credentials: "include" }),
      ]);
      if (categoryResponse.ok) setCategories((await categoryResponse.json()).items);
      if (locationResponse.ok) setLocations((await locationResponse.json()).items);
    })().catch(() => setNotice("Unable to load category and location options."));
  }, [router]);

  function selectImages(fileList: FileList | null) {
    const selected = Array.from(fileList || []);
    if (selected.length > MAX_IMAGES) { setNotice(`Choose up to ${MAX_IMAGES} images for one listing.`); return; }
    const invalid = selected.find(file => !ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES);
    if (invalid) { setNotice(`${invalid.name} is not a supported image or exceeds 4 MB.`); return; }
    setImages(selected);
    setNotice("");
  }

  async function edit(item: Listing) {
    setNotice("");
    try {
      const response = await fetch(`${API}/admin/listings/${item._id}`, { credentials: "include" });
      if (response.status === 401) { router.replace("/admin/login"); return; }
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to load listing");
      const listing = data.listing;
      setEditingId(item._id);
      setForm({ displayName: listing.displayName, publicBio: listing.publicBio, categoryId: String(listing.categoryId), locationId: String(listing.locationId) });
      setImages([]);
      setShowForm(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to load listing"); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(editingId ? `${API}/admin/listings/${editingId}` : `${API}/admin/listings`, {
        method: editingId ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? form : { ...form, adultEligibilityChecked: true, consentConfirmed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Unable to create listing");

      const listingId = (editingId || data.listing._id) as string;
      const displayName = data.listing.displayName as string;
      const selectedImages = images;
      setForm({ displayName: "", publicBio: "", categoryId: "", locationId: "" });
      setEditingId(null);
      setImages([]);
      setShowForm(false);

      if (selectedImages.length) {
        const result = await uploadListingImages(listingId, selectedImages);
        if (result.failed.length) {
          setRetryUpload({ listingId, displayName, files: result.failed });
          setNotice(`${editingId ? "Listing updated" : "Listing submitted"}. ${result.uploaded} image(s) queued; ${result.failed.length} upload(s) failed. Retry below.`);
        } else {
          setNotice(`${editingId ? "Listing updated" : "Listing submitted"}. ${result.uploaded} image(s) queued for review; approved images will appear in the profile gallery.`);
        }
      } else {
        setNotice(editingId ? "Listing updated and resubmitted for moderation." : "Listing submitted for moderation.");
      }
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to create listing");
    } finally {
      setBusy(false);
    }
  }

  async function retryFailedUploads() {
    if (!retryUpload) return;
    setBusy(true);
    const result = await uploadListingImages(retryUpload.listingId, retryUpload.files);
    if (result.failed.length) {
      setRetryUpload({ ...retryUpload, files: result.failed });
      setNotice(`${result.uploaded} image(s) queued; ${result.failed.length} still need retrying.`);
    } else {
      setRetryUpload(null);
      setNotice(`All remaining images for ${retryUpload.displayName} are queued for review.`);
    }
    setBusy(false);
  }

  async function moderate(item: Listing, nextStatus: string) {
    const response = await fetch(`${API}/admin/listings/${item._id}/moderation`, {
      method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }),
    });
    const data = await response.json();
    if (!response.ok) { setNotice(data.error || "Moderation failed"); return; }
    setNotice(`Listing ${nextStatus}.`);
    await load();
  }

  return <div className="admin-layout">
    <aside className="sidebar">
      <a className="brand" href="/">SAUMYA KAPOOR</a>
      <a className="side-link" href="/admin">Overview</a>
      <a className="side-link active" href="/admin/listings">Listings</a>
      <a className="side-link" href="/admin/content">Articles</a>
      <a className="side-link" href="/admin/moderation">Moderation</a>
      <a className="side-link" href="/admin/media">Media review</a>
    </aside>
    <main className="admin-main">
      <div className="eyebrow">Directory management</div>
      <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 38, margin: "8px 0" }}>Professional listings</h1>
      <p className="muted">Manage non-sexual professional directory profiles. New and edited records enter moderation and are not public until approved.</p>
      <div className="listing-toolbar">
        <select value={status} onChange={event => { setPage(1); setStatus(event.target.value); }}><option value="all">All statuses</option><option value="draft">Draft</option><option value="pending_review">Pending review</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option></select>
        <button className="btn" onClick={() => { if (showForm) { setEditingId(null); setForm({ displayName: "", publicBio: "", categoryId: "", locationId: "" }); setImages([]); } setShowForm(value => !value); }}>{showForm ? "Close form" : "Add listing"}</button>
      </div>
      {showForm && <form className="listing-form" onSubmit={create}>
        <h2>{editingId ? "Edit listing" : "Add a listing"}</h2>
        <label>Display name<input required minLength={2} maxLength={100} value={form.displayName} onChange={event => setForm({ ...form, displayName: event.target.value })} /></label>
        <label>Public biography<textarea required minLength={20} maxLength={3000} rows={4} value={form.publicBio} onChange={event => setForm({ ...form, publicBio: event.target.value })} /></label>
        <label>Category<select required value={form.categoryId} onChange={event => setForm({ ...form, categoryId: event.target.value })}><option value="">Choose a category</option>{categories.filter(item => item.isActive !== false).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
        <label>Location<select required value={form.locationId} onChange={event => setForm({ ...form, locationId: event.target.value })}><option value="">Choose a location</option>{locations.filter(item => item.isActive !== false).map(item => <option key={item._id} value={item._id}>{item.city}, {item.state}</option>)}</select></label>
        <label>Profile images (up to 12; JPEG, PNG, or WebP; 4 MB max each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => selectImages(event.target.files)} /></label>
        {images.length > 0 && <p className="muted">{images.length} image(s) selected: {images.map(file => file.name).join(", ")}</p>}
        <p className="muted">Images are uploaded privately and must be approved under Media review before appearing in the profile gallery. By submitting, you confirm the person is an adult and has explicitly consented to this public directory listing. Use only media you have permission to publish.</p>
        <button className="btn" disabled={busy}>{busy ? "Saving…" : editingId ? "Save and resubmit for moderation" : "Submit for moderation"}</button>
      </form>}
      {notice && <p role="status" className="muted">{notice}</p>}
      {retryUpload && <section className="stat"><h2>Retry image uploads for {retryUpload.displayName}</h2><p className="muted">{retryUpload.files.map(file => file.name).join(", ")}</p><button className="btn" disabled={busy} onClick={retryFailedUploads}>{busy ? "Uploading…" : `Retry ${retryUpload.files.length} image(s)`}</button></section>}
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Slug</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={5}>Loading…</td></tr> : items.length ? items.map(item => <tr key={item._id}><td>{item.displayName}</td><td>{item.slug}</td><td><span className={`status status-${item.moderationStatus}`}>{item.moderationStatus.replaceAll("_", " ")}</span></td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td>{(role !== "editor" || item.moderationStatus !== "approved") && <button className="text-action" onClick={() => edit(item)}>Edit</button>}{role !== "editor" && item.moderationStatus === "pending_review" ? <><button className="text-action" onClick={() => moderate(item, "approved")}>Approve</button> <button className="text-action" onClick={() => moderate(item, "rejected")}>Reject</button></> : null}</td></tr>) : <tr><td colSpan={5}>No listings found.</td></tr>}
      </tbody></table></div>
      {pages > 1 && <nav className="pagination" aria-label="Listing pages"><button className="text-action" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>← Previous</button><span>Page {page} of {pages}</span><button className="text-action" disabled={page >= pages || loading} onClick={() => setPage(value => value + 1)}>Next →</button></nav>}
    </main>
  </div>;
}
