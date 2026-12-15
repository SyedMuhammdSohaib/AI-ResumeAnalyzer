"use client";

import { useState } from "react";

import { postApi, saveBlob } from "@/lib/api";
import { addHistory, jobFromDescription } from "@/lib/history";
import type { CoverLetterResult } from "@/lib/types";
import { useAuth } from "./AuthContext";
import CopyButton from "./CopyButton";
import HelpfulPrompt from "./HelpfulPrompt";
import { useResume } from "./ResumeContext";

const MIN_JD_LENGTH = 20;

export default function CoverLetter() {
  const { file, jobDescription } = useResume();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [letter, setLetter] = useState("");
  // Bumped for each new letter, so "Was this helpful?" asks again (not on edits).
  const [letterId, setLetterId] = useState(0);

  const jd = jobDescription.trim();
  const ready = file !== null && jd.length >= MIN_JD_LENGTH;

  async function generate() {
    if (!file || !ready || loading) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("job_description", jd);
      const result = await postApi<CoverLetterResult>("/cover-letter", form);
      setLetter(result.cover_letter);
      setLetterId((id) => id + 1);
      void addHistory(user, {
        kind: "cover_letter",
        fileName: file.name,
        result: { cover_letter: result.cover_letter, job: jobFromDescription(jd) },
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function download() {
    saveBlob(new Blob([letter], { type: "text/plain;charset=utf-8" }), "cover-letter.txt");
  }

  return (
    <section className="card">
      <h2>Cover letter</h2>
      <p className="muted tool-hint">
        {ready
          ? "Writes a cover letter for this job using only facts from your resume."
          : "Upload your resume and paste a job description above to generate a cover letter."}
      </p>
      <button className="primary" onClick={generate} disabled={!ready || loading}>
        {loading ? "Writing…" : letter ? "Write again" : "Write cover letter ✉️"}
      </button>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {letter && (
        <>
          <textarea
            className="jd letter"
            rows={16}
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            aria-label="Generated cover letter"
          />
          <div className="actions">
            <CopyButton text={letter} />
            <button type="button" className="ghost" onClick={download}>
              Download .txt
            </button>
          </div>
          <HelpfulPrompt key={letterId} tool="cover_letter" />
        </>
      )}
    </section>
  );
}
