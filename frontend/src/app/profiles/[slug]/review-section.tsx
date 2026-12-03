"use client";

import { FormEvent, useState } from "react";

type Review = { reviewerName: string; rating: number; reviewText: string; createdAt: string };

export default function ReviewSection({ slug, items, average, count }: { slug: string; items: Review[]; average: number; count: number }) {
  const [rating, setRating] = useState(0);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setNotice("");
    try {
      const response = await fetch(`/api/public/profiles/${encodeURIComponent(slug)}/reviews`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, reviewerName, reviewText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit review");
      setNotice(data.message || "Thanks. Your review is pending approval.");
      setRating(0); setReviewerName(""); setReviewText("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not submit review"); }
    finally { setBusy(false); }
  }

  return <section className="profile-reviews" aria-labelledby="profile-reviews-heading">
    <div className="profile-reviews-heading"><div><p className="eyebrow">Community feedback</p><h2 id="profile-reviews-heading">Reviews</h2></div>
      <div className="review-score" aria-label={count ? `${average.toFixed(1)} out of 5 stars from ${count} reviews` : "No reviews yet"}>
        <strong>{count ? average.toFixed(1) : "—"}</strong><span aria-hidden="true">★★★★★</span><small>{count} {count === 1 ? "review" : "reviews"}</small>
      </div>
    </div>
    <div className="review-list">{items.length ? items.map((review, index) => <article className="review-item" key={`${review.createdAt}-${index}`}>
      <div className="review-item-heading"><strong>{review.reviewerName || "Guest"}</strong><span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></div>
      <time className="muted" dateTime={review.createdAt}>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(review.createdAt))}</time>
      <p>{review.reviewText}</p>
    </article>) : <p className="empty-state">No approved reviews yet. Be the first to share feedback.</p>}</div>
    <form className="review-form" onSubmit={submit}>
      <h3>Write a review</h3>
      <p className="muted" id="review-guidance">Share respectful, factual feedback about professional work. Reviews are checked before they appear.</p>
      <fieldset className="rating-picker"><legend>Your rating</legend><div aria-label="Your rating">
        {[1, 2, 3, 4, 5].map(value => <button type="button" aria-pressed={rating === value} aria-label={`${value} ${value === 1 ? "star" : "stars"}`} className={rating >= value ? "selected" : ""} key={value} onClick={() => setRating(value)}>★</button>)}
      </div></fieldset>
      <label>Your name (optional; displayed publicly)<input maxLength={60} value={reviewerName} onChange={event => setReviewerName(event.target.value)} /></label>
      <label>Your review<textarea required minLength={10} maxLength={1500} rows={4} aria-describedby="review-guidance" value={reviewText} onChange={event => setReviewText(event.target.value)} /></label>
      <button className="btn" disabled={busy || rating === 0}>{busy ? "Submitting…" : "Submit review"}</button>
      {notice && <p role="status" className="muted">{notice}</p>}
    </form>
  </section>;
}
