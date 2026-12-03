"use client";
import { AdminSidebar } from "@/components/admin-sidebar";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const API = "/api";
type Article = { _id: string; title: string; slug: string; excerpt: string; body: string; status: string; updatedAt: string };
type Video = { _id: string; title: string; description: string; source: "youtube" | "upload"; videoId?: string; status: string; updatedAt: string };

export default function ContentPage() {
  const router = useRouter();
  const [items, setItems] = useState<Article[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [role, setRole] = useState("");
  const [form, setForm] = useState({ title: "", excerpt: "", body: "" });
  const [editing, setEditing] = useState<Article | null>(null);
  const [videoForm, setVideoForm] = useState({ title: "", description: "", url: "" });
  const [uploadedVideo, setUploadedVideo] = useState<File | null>(null);
  const [uploadedVideoForm, setUploadedVideoForm] = useState({ title: "", description: "" });
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = useCallback(async () => {
    const me = await fetch(`${API}/auth/me`, { credentials: "include" });
    if (!me.ok) { router.replace("/admin/login"); return; }
    setRole((await me.json()).user.role);
    const response = await fetch(`${API}/admin/articles?page=${page}&limit=20`, { credentials: "include" });
    if (response.status === 401) { router.replace("/admin/login"); return; }
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "Unable to load articles");
    setItems(data.items || []);
    setPages(data.pagination?.pages || 1);
    const videoResponse = await fetch(`${API}/admin/videos`, { credentials: "include" });
    if (!videoResponse.ok) throw Error("Unable to load videos");
    setVideos((await videoResponse.json()).items || []);
  }, [page, router]);

  useEffect(() => { void load().catch(error => setNotice(error instanceof Error ? error.message : "Unable to load articles.")); }, [load]);

  function startEdit(item: Article) {
    setEditing(item);
    setForm({ title: item.title, excerpt: item.excerpt || "", body: item.body });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditing(null);
    setForm({ title: "", excerpt: "", body: "" });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const response = await fetch(editing ? `${API}/admin/articles/${editing._id}` : `${API}/admin/articles`, {
        method: editing ? "PATCH" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not save article");
      setNotice(editing ? "Article updated and saved as a draft." : "Draft saved.");
      cancelEdit();
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function change(item: Article, status: string) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`${API}/admin/articles/${item._id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Update failed");
      setNotice(`Article ${status}.`);
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusy(false); }
  }

  function startEditVideo(item: Video) {
    setEditingVideo(item);
    setVideoForm({ title: item.title, description: item.description || "", url: item.videoId ? `https://www.youtube.com/watch?v=${item.videoId}` : "" });
    setNotice("");
  }

  async function saveVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const payload = editingVideo?.source === "upload" ? { title: videoForm.title, description: videoForm.description } : videoForm;
      const response = await fetch(editingVideo ? `${API}/admin/videos/${editingVideo._id}` : `${API}/admin/videos`, {
        method: editingVideo ? "PATCH" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Could not save video");
      setNotice(editingVideo ? "Video updated and saved as a draft." : "Video saved as a draft.");
      setEditingVideo(null); setVideoForm({ title: "", description: "", url: "" });
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Video save failed"); }
    finally { setBusy(false); }
  }

  async function uploadVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadedVideo) { setNotice("Choose a video file to upload."); return; }
    setBusy(true); setNotice("");
    try {
      const form = new FormData(); form.append("video", uploadedVideo); form.append("title", uploadedVideoForm.title); form.append("description", uploadedVideoForm.description);
      const response = await fetch(`${API}/admin/videos/upload`, { method: "POST", credentials: "include", body: form });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Video upload failed");
      setNotice("Video uploaded as a draft. An admin can publish it from the video library.");
      setUploadedVideo(null); setUploadedVideoForm({ title: "", description: "" });
      const fileInput = document.getElementById("video-file-upload") as HTMLInputElement | null; if (fileInput) fileInput.value = "";
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Video upload failed"); }
    finally { setBusy(false); }
  }

  async function changeVideo(item: Video, status: string) {
    setBusy(true); setNotice("");
    try {
      const response = await fetch(`${API}/admin/videos/${item._id}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Video update failed");
      setNotice(`Video ${status}.`);
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Video update failed"); }
    finally { setBusy(false); }
  }

  return <div className="admin-layout">
    <AdminSidebar active="articles" />
    <main className="admin-main">
      <div className="eyebrow">Content studio</div><h1>Blog &amp; videos</h1><p className="muted">Draft articles and videos for the public homepage. Editors can draft content; admins can publish it.</p>
      {notice && <p role="status" className="muted">{notice}</p>}
      <form className="listing-form" onSubmit={save}>
        <h2>{editing ? `Edit: ${editing.title}` : "Create an article"}</h2>
        <label>Title<input required minLength={3} maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
        <label>Excerpt<input maxLength={320} value={form.excerpt} onChange={event => setForm({ ...form, excerpt: event.target.value })} /></label>
        <label>Article body<textarea required minLength={20} maxLength={30000} rows={10} value={form.body} onChange={event => setForm({ ...form, body: event.target.value })} /></label>
        <div className="media-actions"><button className="btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save draft"}</button>{editing && <button type="button" className="btn btn-outline" disabled={busy} onClick={cancelEdit}>Cancel edit</button>}</div>
      </form>
      <h2>Existing articles</h2>
      <div className="table-wrap"><table><thead><tr><th>Title</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item._id}><td>{item.title}</td><td>{item.status}</td><td>{new Date(item.updatedAt).toLocaleDateString()}</td><td><button className="text-action" onClick={() => startEdit(item)}>Edit</button>{item.status === "published" ? <button className="text-action" disabled={busy} onClick={() => change(item, "archived")}>Archive</button> : <>{role !== "editor" && <button className="text-action" disabled={busy} onClick={() => change(item, "published")}>Publish</button>}<button className="text-action" disabled={busy} onClick={() => change(item, "draft")}>Draft</button></>}</td></tr>) : <tr><td colSpan={4}>No articles found.</td></tr>}</tbody></table></div>
      {pages > 1 && <nav className="pagination" aria-label="Article pages"><button className="text-action" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>← Previous</button><span>Page {page} of {pages}</span><button className="text-action" disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Next →</button></nav>}
      <section className="content-video-admin">
        <h2>{editingVideo ? `Edit video: ${editingVideo.title}` : "Add a YouTube video"}</h2>
        <form className="listing-form" onSubmit={saveVideo}>
          <label>Video title<input required minLength={3} maxLength={140} value={videoForm.title} onChange={event => setVideoForm({ ...videoForm, title: event.target.value })} /></label>
          {editingVideo?.source === "upload" ? <p className="muted">This entry uses an uploaded video file. Its title and description can be edited here.</p> : <label>YouTube URL<input required type="url" placeholder="https://www.youtube.com/watch?v=…" value={videoForm.url} onChange={event => setVideoForm({ ...videoForm, url: event.target.value })} /></label>}
          <label>Description (optional)<textarea maxLength={400} rows={3} value={videoForm.description} onChange={event => setVideoForm({ ...videoForm, description: event.target.value })} /></label>
          <div className="media-actions"><button className="btn" disabled={busy}>{busy ? "Saving…" : editingVideo ? "Save video" : "Save video draft"}</button>{editingVideo && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => { setEditingVideo(null); setVideoForm({ title: "", description: "", url: "" }); }}>Cancel edit</button>}</div>
        </form>
        {!editingVideo && <><h2>Upload a video file</h2><p className="muted">MP4, WebM, MOV, or OGG · up to 100 MB. Uploaded videos are saved as drafts.</p>
          <form className="listing-form" onSubmit={uploadVideo}>
            <label>Video title<input required minLength={3} maxLength={140} value={uploadedVideoForm.title} onChange={event => setUploadedVideoForm({ ...uploadedVideoForm, title: event.target.value })} /></label>
            <label>Choose video<input id="video-file-upload" type="file" accept="video/mp4,video/webm,video/quicktime,video/ogg" required onChange={event => setUploadedVideo(event.target.files?.[0] || null)} /></label>
            <label>Description (optional)<textarea maxLength={400} rows={3} value={uploadedVideoForm.description} onChange={event => setUploadedVideoForm({ ...uploadedVideoForm, description: event.target.value })} /></label>
            <button className="btn" disabled={busy}>{busy ? "Uploading…" : "Upload video draft"}</button>
          </form></>}
        <h2>Video library</h2>
        <div className="table-wrap"><table><thead><tr><th>Title</th><th>Type</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{videos.length ? videos.map(video => <tr key={video._id}><td>{video.title}</td><td>{video.source === "upload" ? "Uploaded file" : "YouTube"}</td><td>{video.status}</td><td>{new Date(video.updatedAt).toLocaleDateString()}</td><td><button className="text-action" onClick={() => startEditVideo(video)}>Edit</button>{video.status === "published" ? <button className="text-action" disabled={busy} onClick={() => changeVideo(video, "archived")}>Archive</button> : <>{role !== "editor" && <button className="text-action" disabled={busy} onClick={() => changeVideo(video, "published")}>Publish</button>}<button className="text-action" disabled={busy} onClick={() => changeVideo(video, "draft")}>Draft</button></>}</td></tr>) : <tr><td colSpan={5}>No videos added.</td></tr>}</tbody></table></div>
      </section>
    </main>
  </div>;
}
