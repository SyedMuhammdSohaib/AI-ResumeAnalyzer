// In-app feedback: rate the app (/feedback) and "Was this helpful?" under each tool's
// result. Saved by the backend (supabase/feedback.sql). A vote sends only the tool's
// name and the thumb, never the result or the resume.
import { postApi, requestApi } from "./api";
import { MAX_FEEDBACK_COMMENT, type FeedbackSummary, type FeedbackTool } from "./types";

/** 1-5 stars and an optional comment. The backend allows one rating a day. */
export async function sendRating(rating: number, comment: string): Promise<void> {
  await postApi("/feedback/rating", {
    rating,
    comment: comment.trim().slice(0, MAX_FEEDBACK_COMMENT) || null,
    platform: "web",
  });
}

/** Thumbs up or down on a tool's result. */
export async function sendHelpful(tool: FeedbackTool, helpful: boolean): Promise<void> {
  await postApi("/feedback/helpful", { tool, helpful, platform: "web" });
}

/** For the admin dashboard. */
export const getFeedbackSummary = (token: string) =>
  requestApi<FeedbackSummary>("/admin/feedback", token);
