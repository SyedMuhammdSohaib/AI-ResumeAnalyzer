"use client";

// "Was this helpful? 👍 👎" under a tool's fresh result. Sends only the tool's name and
// the thumb. Give it a `key` that changes with the result, so a new result asks again.
import { useState } from "react";

import { sendHelpful } from "@/lib/feedback";
import type { FeedbackTool } from "@/lib/types";

type State = "ask" | "sending" | "thanks" | "error";

export default function HelpfulPrompt({ tool }: { tool: FeedbackTool }) {
  const [state, setState] = useState<State>("ask");
  const [error, setError] = useState("");

  async function send(helpful: boolean) {
    if (state === "sending" || state === "thanks") return;
    setState("sending");
    try {
      await sendHelpful(tool, helpful);
      setState("thanks");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  if (state === "thanks") {
    return (
      <p className="helpful helpful-thanks" role="status">
        Thanks for the feedback!
      </p>
    );
  }

  const busy = state === "sending";
  return (
    <div className="helpful">
      <div className="helpful-row">
        <span>Was this helpful?</span>
        <button
          type="button"
          className="ghost"
          onClick={() => void send(true)}
          disabled={busy}
          aria-label="Yes, this was helpful"
        >
          👍
        </button>
        <button
          type="button"
          className="ghost"
          onClick={() => void send(false)}
          disabled={busy}
          aria-label="No, this was not helpful"
        >
          👎
        </button>
      </div>
      {state === "error" && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
