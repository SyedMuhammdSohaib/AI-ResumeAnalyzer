import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy · AI Resume Analyzer",
  description: "What AI Resume Analyzer collects, why, and how long it is kept.",
};

const LAST_UPDATED = "December 3, 2026";

export default function PrivacyPage() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">Privacy</span>
        <h1>Privacy Policy</h1>
        <p>
          Last updated: {LAST_UPDATED}. This page explains what AI Resume Analyzer collects when you
          use it, why, and what happens to it. In short: your resume is used only to answer your
          request and is not saved, and an account is optional.
        </p>
      </header>

      <section className="card policy">
        <h2>Your resume</h2>
        <p>
          When you use a tool, the file you upload (PDF or Word) and any job description you paste
          are sent to our server. The server reads the text from the file and sends it to{" "}
          <a href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer">
            Groq
          </a>
          , the AI provider that writes the feedback. The answer is sent back to your browser.
        </p>
        <ul>
          <li>We do not save your resume, its text or the results on our server.</li>
          <li>
            Our server logs only technical details such as the file name and the size of the text,
            to help fix problems. It does not log the contents of your resume.
          </li>
          <li>Groq processes the text under its own privacy policy, linked above.</li>
        </ul>
      </section>

      <section className="card policy">
        <h2>History</h2>
        <p>
          The History page stores your past analyses and roadmaps in your own browser (local
          storage). This data never leaves your device and we cannot see it. You can delete it at
          any time with &ldquo;Clear all&rdquo; on the{" "}
          <Link href="/history" className="text-link">
            History
          </Link>{" "}
          page or by clearing your browser&rsquo;s site data.
        </p>
      </section>

      <section className="card policy">
        <h2>Accounts (optional)</h2>
        <p>
          Every tool works without an account. If you sign up, your account is managed by{" "}
          <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer">
            Supabase
          </a>
          , our authentication provider, which stores:
        </p>
        <ul>
          <li>your name and email address;</li>
          <li>your password, stored by Supabase in hashed form (we never see it);</li>
          <li>
            if you sign in with Google, the basic profile Google shares: your name, email address
            and profile picture link.
          </li>
        </ul>
        <p>
          We use this only to let you log in. We do not sell it, share it for advertising or send
          you marketing email. Supabase sends account emails, such as sign-up confirmation and
          password reset links. Your login session is kept in your browser until you log out.
        </p>
      </section>

      <section className="card policy">
        <h2>Hosting, cookies and tracking</h2>
        <p>
          The site and server are hosted on{" "}
          <a
            href="https://vercel.com/legal/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
          >
            Vercel
          </a>
          , which may keep standard request logs (such as IP address and browser type) for security
          and reliability. We do not use advertising, analytics or tracking cookies.
        </p>
      </section>

      <section className="card policy">
        <h2>Your choices</h2>
        <ul>
          <li>Use the tools without an account, and nothing about you is stored by us.</li>
          <li>Clear your History at any time from the History page.</li>
          <li>
            To delete your account and its data, contact us through the{" "}
            <Link href="/contact" className="text-link">
              Contact
            </Link>{" "}
            page and we will remove it.
          </li>
        </ul>
      </section>

      <section className="card policy">
        <h2>Changes and contact</h2>
        <p>
          If this policy changes, we will update this page and the date at the top. Questions? Reach
          us through the{" "}
          <Link href="/contact" className="text-link">
            Contact
          </Link>{" "}
          page.
        </p>
      </section>
    </main>
  );
}
