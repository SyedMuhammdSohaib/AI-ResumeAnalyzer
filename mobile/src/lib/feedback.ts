// In-app feedback: rate the app (Profile) and "Was this helpful?" under each tool's result.
// Sent to the backend, which saves it (supabase/feedback.sql). A vote sends only the tool's
// name and the thumb, never the result or the resume.
import type { FeedbackSummary, FeedbackTool } from "@web/types";
import { Platform } from "react-native";

import { postApi, requestApi } from "./api";

export type { FeedbackSummary, FeedbackTool };

/** Same as the backend's limit. */
export const MAX_FEEDBACK_COMMENT = 500;

export const FEEDBACK_TOOL_LABELS: Record<FeedbackTool, string> = {
  analysis: "Resume Analyzer",
  auto_improve: "Auto-Improve",
  bullet_rewriter: "Bullet Rewriter",
  roadmap: "Skill Roadmap",
  interview: "Interview Questions",
  cover_letter: "Cover Letter",
};

function platform(): "web" | "android" {
  return Platform.OS === "web" ? "web" : "android";
}

/** 1-5 stars and an optional comment. The backend allows one rating a day. */
export async function sendRating(rating: number, comment: string): Promise<void> {
  await postApi("/feedback/rating", {
    rating,
    comment: comment.trim().slice(0, MAX_FEEDBACK_COMMENT) || null,
    platform: platform(),
  });
}

/** Thumbs up or down on a tool's result. */
export async function sendHelpful(tool: FeedbackTool, helpful: boolean): Promise<void> {
  await postApi("/feedback/helpful", { tool, helpful, platform: platform() });
}

/** For the admin dashboard. */
export function getFeedbackSummary(token: string): Promise<FeedbackSummary> {
  return requestApi<FeedbackSummary>("/admin/feedback", token);
}
