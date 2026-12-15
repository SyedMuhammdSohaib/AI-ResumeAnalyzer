import type { Metadata } from "next";
import Link from "next/link";

import RateApp from "@/components/RateApp";

export const metadata: Metadata = {
  title: "Rate the app · AI Resume Analyzer",
  description: "Rate AI Resume Analyzer and tell us what to improve.",
};

export default function FeedbackPage() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">Feedback</span>
        <h1>Rate the app</h1>
        <p>
          How is AI Resume Analyzer working for you? Pick 1 to 5 stars and, if you like, tell us
          what to improve. You can rate once a day.
        </p>
      </header>

      <section className="card">
        <RateApp />
        <p className="muted rate-privacy">
          Only your stars, your comment and whether you use the website or the app are saved. See
          the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </main>
  );
}
