"use client";

import { useState } from "react";

import { postApi, saveBlob } from "@/lib/api";
import { addHistory } from "@/lib/history";
import type { InterviewPrep, InterviewQuestion } from "@/lib/types";
import { useAuth } from "./AuthContext";
import CopyButton from "./CopyButton";
import LanguageSelect from "./LanguageSelect";
import HelpfulPrompt from "./HelpfulPrompt";
import { useResume } from "./ResumeContext";
import ResumeInput from "./ResumeInput";

// Must match MAX_INTERVIEW_QUESTIONS in the backend.
const MAX_QUESTIONS = 30;
const DEFAULT_QUESTIONS = 10;

const CATEGORIES: InterviewQuestion["category"][] = [
  "Technical",
  "Experience",
  "Behavioral",
  "Situational",
];

export default function InterviewQuestions() {
  const { file, jobDescription, language } = useResume();
  const { user } = useAuth();
  const [targetRole, setTargetRole] = useState("");
  const [countText, setCountText] = useState(String(DEFAULT_QUESTIONS));
  const count = Number(countText);
  const countValid = Number.isInteger(count) && count >= 1 && count <= MAX_QUESTIONS;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterviewPrep | null>(null);

  async function submit() {
    if (!file || loading || !countValid) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      if (jobDescription.trim()) form.append("job_description", jobDescription.trim());
      if (targetRole.trim()) form.append("target_role", targetRole.trim());
      form.append("language", language);
      form.append("count", String(count));
      const prep = await postApi<InterviewPrep>("/interview-questions", form);
      setResult(prep);
      void addHistory(user, { kind: "interview", fileName: file.name, result: prep });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="analyzer">
      <ResumeInput jdHint="optional, the questions will target this job">
        <label className="field-label" htmlFor="target-role">
          Target role{" "}
          <span className="muted">(optional, e.g. &ldquo;Frontend Developer&rdquo;)</span>
        </label>
        <input
          id="target-role"
          className="select"
          maxLength={200}
          placeholder="Leave empty to let AI pick the role from your resume"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
        />

        <label className="field-label" htmlFor="question-count">
          Number of questions <span className="muted">(1 to {MAX_QUESTIONS})</span>
        </label>
        <input
          id="question-count"
          className="select count-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUESTIONS}
          step={1}
          value={countText}
          onChange={(e) => setCountText(e.target.value)}
        />
        {!countValid && (
          <p className="error" role="alert">
            Choose a whole number from 1 to {MAX_QUESTIONS}.
          </p>
        )}

        <LanguageSelect />

        <button className="primary" onClick={submit} disabled={!file || loading || !countValid}>
          {loading
            ? "Writing your questions…"
            : `Get ${countValid ? count : ""} interview ${count === 1 ? "question" : "questions"} 🎤`}
        </button>

        {loading && (
          <p className="status" role="status">
            <span className="spinner" /> Reading your resume and preparing questions — this can take
            up to a minute…
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </ResumeInput>

      {result && (
        <>
          <InterviewResult data={result} />
          <HelpfulPrompt tool="interview" />
        </>
      )}
    </div>
  );
}

function toText(data: InterviewPrep): string {
  const blocks = data.questions.map(
    (q, i) =>
      `${i + 1}. [${q.category}] ${q.question}\n` +
      `   Why they ask: ${q.why}\n` +
      `   Sample answer: ${q.sample_answer}\n` +
      `   Tip: ${q.tip}`,
  );
  return `Interview questions for ${data.target_role}\n\n${blocks.join("\n\n")}\n`;
}

export function InterviewResult({ data }: { data: InterviewPrep }) {
  const [category, setCategory] = useState<InterviewQuestion["category"] | "All">("All");
  const [shown, setShown] = useState<Set<number>>(new Set());
  const present = CATEGORIES.filter((c) => data.questions.some((q) => q.category === c));
  const allShown = shown.size === data.questions.length;

  function toggle(index: number) {
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function toggleAll() {
    setShown(allShown ? new Set() : new Set(data.questions.map((_, i) => i)));
  }

  function download() {
    saveBlob(
      new Blob([toText(data)], { type: "text/plain;charset=utf-8" }),
      "interview-questions.txt",
    );
  }

  return (
    <div className="results">
      <section className="card">
        <h2>Interview questions for {data.target_role}</h2>
        <p className="muted interview-intro">
          Practice first: try answering each question out loud, then open the sample answer. Replace
          placeholders like [X]% with your real numbers.
        </p>
        <div className="history-toolbar">
          <div className="filters" role="group" aria-label="Filter questions">
            {(["All", ...present] as const).map((c) => (
              <button
                key={c}
                type="button"
                className={`filter${category === c ? " active" : ""}`}
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="ghost" onClick={toggleAll}>
              {allShown ? "Hide all answers" : "Show all answers"}
            </button>
            <CopyButton text={toText(data)} label="Copy all" />
            <button type="button" className="ghost" onClick={download}>
              Download .txt
            </button>
          </div>
        </div>
      </section>

      <ol className="interview-list">
        {data.questions.map((q, i) => {
          if (category !== "All" && q.category !== category) return null;
          const open = shown.has(i);
          return (
            <li key={i} className="card interview-item">
              <div className="interview-head">
                <span className="step-number">{i + 1}</span>
                <span className={`category ${q.category.toLowerCase()}`}>{q.category}</span>
              </div>
              <p className="interview-question">{q.question}</p>
              <p className="muted interview-why" dir="auto">
                {q.why}
              </p>
              <button
                type="button"
                className="ghost"
                aria-expanded={open}
                onClick={() => toggle(i)}
              >
                {open ? "Hide sample answer" : "Show sample answer"}
              </button>
              {open && (
                <div className="interview-answer">
                  <div className="after">
                    <p>{q.sample_answer}</p>
                    <CopyButton text={q.sample_answer} />
                  </div>
                  <p className="interview-tip" dir="auto">
                    <span className="tag">Tip</span>
                    {q.tip}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
