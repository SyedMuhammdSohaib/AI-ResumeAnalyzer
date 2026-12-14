"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  clearHistory,
  loadHistory,
  loadLocalHistory,
  moveLocalHistoryToAccount,
  removeHistory,
  usesAccount,
  type HistoryEntry,
} from "@/lib/history";
import { useAuth } from "./AuthContext";
import CopyButton from "./CopyButton";
import { Results } from "./ResumeAnalyzer";
import { InterviewResult } from "./InterviewQuestions";
import { RoadmapResult } from "./SkillRoadmap";

type Filter = "all" | HistoryEntry["kind"];

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "analysis", label: "Analyses" },
  { value: "roadmap", label: "Roadmaps" },
  { value: "interview", label: "Interviews" },
  { value: "cover_letter", label: "Cover letters" },
];

const KIND_LABELS: Record<HistoryEntry["kind"], string> = {
  analysis: "Analysis",
  roadmap: "Roadmap",
  interview: "Interview",
  cover_letter: "Cover letter",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function History() {
  const { enabled, loading: authLoading, user } = useAuth();
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const [moving, setMoving] = useState(false);
  const inAccount = usesAccount(user);
  const userId = user?.id ?? null;

  // Reload when the login state is known or changes. localStorage only exists in the
  // browser, so this runs after mounting.
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setEntries(null);
    setError(null);
    loadHistory(user).then(
      (list) => !cancelled && setEntries(list),
      (err: Error) => {
        if (cancelled) return;
        setError(`Could not load your account history. ${err.message}`);
        setEntries([]);
      },
    );
    setLocalCount(usesAccount(user) ? loadLocalHistory().length : 0);
    return () => {
      cancelled = true;
    };
    // Keyed on the user id: the user object is replaced on every token refresh.
  }, [authLoading, userId]);

  async function remove(id: string) {
    try {
      await removeHistory(user, id);
      setEntries((prev) => prev?.filter((entry) => entry.id !== id) ?? null);
    } catch (err) {
      setError(`Could not delete it. ${(err as Error).message}`);
    }
  }

  async function clearAll() {
    const question = inAccount
      ? "Delete all saved results from your account? This removes them on every device."
      : "Delete all saved results from this browser?";
    if (!window.confirm(question)) return;
    try {
      await clearHistory(user);
      setEntries([]);
    } catch (err) {
      setError(`Could not delete your history. ${(err as Error).message}`);
    }
  }

  async function moveToAccount() {
    if (!user || moving) return;
    setMoving(true);
    setError(null);
    try {
      await moveLocalHistoryToAccount(user);
      setLocalCount(0);
      setEntries(await loadHistory(user));
    } catch (err) {
      setError(`Could not move your history. ${(err as Error).message}`);
    } finally {
      setMoving(false);
    }
  }

  if (authLoading || entries === null) return null;

  const notes = (
    <>
      <p className="muted storage-note">
        {inAccount ? (
          <>
            Saved to your account, so you see the same history on every device you log in on.
          </>
        ) : enabled ? (
          <>
            Saved in this browser only.{" "}
            <Link href="/login" className="text-link">
              Log in
            </Link>{" "}
            to keep your history on every device.
          </>
        ) : (
          <>Saved in this browser only.</>
        )}
      </p>
      {localCount > 0 && (
        <section className="card move-banner">
          <p>
            You have {localCount} {localCount === 1 ? "result" : "results"} saved in this browser
            from before you logged in.
          </p>
          <button type="button" className="primary" onClick={moveToAccount} disabled={moving}>
            {moving ? "Moving…" : "Move to my account"}
          </button>
        </section>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );

  if (entries.length === 0) {
    return (
      <div className="history">
        {notes}
        <section className="card empty-state">
          <h2>No history yet</h2>
          <p className="muted">
            Results from the <Link href="/analyze" className="text-link">Analyzer</Link>, the{" "}
            <Link href="/skill-roadmap" className="text-link">Skill Roadmap</Link>,{" "}
            <Link href="/interview-questions" className="text-link">Interview Questions</Link> and{" "}
            <Link href="/cover-letter" className="text-link">Cover Letter</Link> are saved here
            automatically, so you can see how your resume improves over time.
          </p>
        </section>
      </div>
    );
  }

  // Oldest first, so each score can be compared with the one before it.
  const analyses = entries
    .filter((e): e is Extract<HistoryEntry, { kind: "analysis" }> => e.kind === "analysis")
    .reverse();
  const previousScore = new Map<string, number>();
  analyses.forEach((entry, i) => {
    if (i > 0) previousScore.set(entry.id, analyses[i - 1].result.ats_score);
  });

  const visible = filter === "all" ? entries : entries.filter((e) => e.kind === filter);

  return (
    <div className="history">
      {notes}
      {analyses.length > 1 && <ScoreTrend analyses={analyses.slice(-10)} />}

      <div className="history-toolbar">
        <div className="filters" role="group" aria-label="Filter history">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`filter${filter === f.value ? " active" : ""}`}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" className="ghost" onClick={clearAll}>
          Clear all
        </button>
      </div>

      {visible.length === 0 && <p className="muted">Nothing saved in this category yet.</p>}

      <ul className="history-list">
        {visible.map((entry) => {
          const isOpen = openId === entry.id;
          const prev = previousScore.get(entry.id);
          return (
            <li key={entry.id} className="card history-item">
              <div className="history-row">
                <span className={`kind ${entry.kind}`}>
                  {KIND_LABELS[entry.kind]}
                </span>
                <div className="history-info">
                  <strong className="file-name">{entry.fileName}</strong>
                  <span className="muted">{formatDate(entry.createdAt)}</span>
                </div>
                {entry.kind === "analysis" ? (
                  <div className="history-metric">
                    <strong>{entry.result.ats_score}</strong>
                    <span className="muted"> ATS</span>
                    {prev !== undefined && <Delta value={entry.result.ats_score - prev} />}
                  </div>
                ) : entry.kind === "roadmap" ? (
                  <div className="history-metric">
                    <span>{entry.result.target_role}</span>
                    <span className="muted"> · {entry.result.gaps.length} skills</span>
                  </div>
                ) : entry.kind === "interview" ? (
                  <div className="history-metric">
                    <span>{entry.result.target_role}</span>
                    <span className="muted"> · {entry.result.questions.length} questions</span>
                  </div>
                ) : (
                  <div className="history-metric">
                    <span>{entry.result.job ?? "Cover letter"}</span>
                  </div>
                )}
                <div className="actions">
                  <button
                    type="button"
                    className="ghost"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : entry.id)}
                  >
                    {isOpen ? "Hide" : "View"}
                  </button>
                  <button type="button" className="ghost" onClick={() => remove(entry.id)}>
                    Delete
                  </button>
                </div>
              </div>
              {isOpen && entry.kind === "analysis" && <Results data={entry.result} />}
              {isOpen && entry.kind === "roadmap" && <RoadmapResult data={entry.result} />}
              {isOpen && entry.kind === "interview" && <InterviewResult data={entry.result} />}
              {isOpen && entry.kind === "cover_letter" && (
                <div className="saved-letter">
                  <p className="letter">{entry.result.cover_letter}</p>
                  <div className="actions">
                    <CopyButton text={entry.result.cover_letter} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="delta same">±0</span>;
  return (
    <span className={`delta ${value > 0 ? "up" : "down"}`}>
      {value > 0 ? `+${value}` : value}
    </span>
  );
}

function ScoreTrend({ analyses }: { analyses: Extract<HistoryEntry, { kind: "analysis" }>[] }) {
  const first = analyses[0].result.ats_score;
  const last = analyses[analyses.length - 1].result.ats_score;
  return (
    <section className="card">
      <h2>ATS score progress</h2>
      <p className="muted trend-caption">
        From <strong>{first}</strong> to <strong>{last}</strong> over your last {analyses.length}{" "}
        analyses <Delta value={last - first} />
      </p>
      <div className="trend" role="img" aria-label={`ATS scores: ${analyses.map((a) => a.result.ats_score).join(", ")}`}>
        {analyses.map((entry) => {
          const score = entry.result.ats_score;
          return (
            <div className="trend-col" key={entry.id} title={formatDate(entry.createdAt)}>
              <span className="trend-value">{score}</span>
              <div className="trend-track">
                <div
                  className={`trend-bar${score >= 75 ? " good" : score >= 50 ? " mid" : " low"}`}
                  style={{ height: `${Math.max(score, 3)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
