"use client";

// "Rate the app" form: 1-5 stars, an optional comment and Submit.
// The backend allows one rating per person per day (guests: per network address hash).
import { useState } from "react";

import { sendRating } from "@/lib/feedback";
import { MAX_FEEDBACK_COMMENT } from "@/lib/types";

const STAR_LABELS = ["Very bad", "Bad", "Okay", "Good", "Excellent"];

export default function RateApp() {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating || sending) return;
    setSending(true);
    setError("");
    try {
      await sendRating(rating, comment);
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <p className="rate-thanks" role="status">
        Thank you for rating the app!
      </p>
    );
  }

  return (
    <form className="rate" onSubmit={submit}>
      <div className="stars" role="radiogroup" aria-label="Rating">
        {STAR_LABELS.map((label, i) => {
          const value = i + 1;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} ${value === 1 ? "star" : "stars"}, ${label}`}
              className={value <= rating ? "star on" : "star"}
              onClick={() => setRating(value)}
            >
              ★
            </button>
          );
        })}
      </div>
      <p className="muted star-label">{rating ? STAR_LABELS[rating - 1] : "Choose a star to rate"}</p>

      <label className="field-label" htmlFor="rate-comment">
        Comment <span className="muted">(optional)</span>
      </label>
      <textarea
        id="rate-comment"
        className="jd"
        rows={4}
        maxLength={MAX_FEEDBACK_COMMENT}
        placeholder="Anything we should improve?"
        value={comment}
        onChange={(e) => setComment(e.target.value.slice(0, MAX_FEEDBACK_COMMENT))}
      />
      <p className="muted rate-hint">
        <span>Please don&apos;t include personal details.</span>
        <span>
          {comment.length}/{MAX_FEEDBACK_COMMENT}
        </span>
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <button className="primary" type="submit" disabled={!rating || sending}>
        {sending ? "Sending…" : "Submit"}
      </button>
    </form>
  );
}
