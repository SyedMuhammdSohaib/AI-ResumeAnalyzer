import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy · AI Resume Analyzer",
  description: "What AI Resume Analyzer collects, why, and how long it is kept.",
};

const LAST_UPDATED = "December 15, 2026";

export default function PrivacyPage() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">Privacy</span>
        <h1>Privacy Policy</h1>
        <p>
          Last updated: {LAST_UPDATED}. This page explains what AI Resume Analyzer collects when you
          use it, on this website or in the Android app, why, and what happens to it. In short: your
          resume is used only to answer your request and the file is not saved, and an account is
          optional.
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
          <li>
            We do not save your resume file or its text. Results are kept only as described under
            History below.
          </li>
          <li>
            Our server logs only technical details such as the file name and the size of the text,
            to help fix problems. It does not log the contents of your resume.
          </li>
          <li>Groq processes the text under its own privacy policy, linked above.</li>
          <li>
            When Groq is busy, the same request may go to a backup AI provider instead:{" "}
            <a
              href="https://ai.google.dev/gemini-api/terms"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Gemini
            </a>{" "}
            or{" "}
            <a href="https://openrouter.ai/privacy" target="_blank" rel="noopener noreferrer">
              OpenRouter
            </a>
            , each under its own terms. On free plans these providers may use the text to improve
            their services.
          </li>
        </ul>
      </section>

      <section className="card policy">
        <h2>History</h2>
        <p>
          The History page keeps the results of your analyses, roadmaps, interview questions and
          cover letters: the file name, the scores and the AI&rsquo;s text, which can quote parts of
          your resume. It does not keep the resume file itself.
        </p>
        <ul>
          <li>
            <strong>Logged out:</strong> history is stored only on your own device: in your browser
            (local storage) on the website, or in the app&rsquo;s own storage on your phone. It never
            leaves your device and we cannot see it.
          </li>
          <li>
            <strong>Logged in:</strong> history is saved to your account in Supabase so you see it
            on every device. Only you can read it; database rules block every other account.
          </li>
        </ul>
        <p>
          You can delete single results or everything with &ldquo;Clear all&rdquo; on the{" "}
          <Link href="/history" className="text-link">
            History
          </Link>{" "}
          page. Deleting your account also deletes its history.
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
            and profile picture link. In the Android app you pick the Google account from your
            phone&rsquo;s own account list, and Google shares the same basic profile.
          </li>
        </ul>
        <p>
          We use this only to let you log in. We do not sell it, share it for advertising or send
          you marketing email. Supabase sends account emails, such as sign-up confirmation and
          password reset links. Your login session is kept in your browser, or in the app on your
          phone, until you log out.
        </p>
        <p>
          The site owner can see account details (name, email, sign-in method, sign-up and last
          login dates) and saved History in an admin dashboard. This is used only to run the
          service, deal with abuse and delete accounts on request.
        </p>
      </section>

      <section className="card policy">
        <h2>The Android app</h2>
        <p>
          The Android app uses the same server, the same AI providers and the same accounts as this
          website, so everything above applies to it too. In addition, the app keeps a few things
          only on your phone:
        </p>
        <ul>
          <li>your history, while you are logged out;</li>
          <li>your login session, while you are logged in;</li>
          <li>the feedback language you chose and the ticks on your improvement checklists.</li>
        </ul>
        <p>
          These stay on the phone and are not sent to us. Logging out removes the login session,
          and uninstalling the app (or clearing its storage in Android settings) removes all of
          them. The app does not use advertising, analytics or tracking, and it does not ask for
          access to your contacts, location, camera or files beyond the resume you choose to
          upload.
        </p>
      </section>

      <section className="card policy">
        <h2>Feedback</h2>
        <p>
          You can rate the app (1 to 5 stars, with an optional comment) and answer &ldquo;Was this
          helpful?&rdquo; under a tool&rsquo;s result. Giving feedback is optional. When you do, our
          server saves it in our Supabase database:
        </p>
        <ul>
          <li>the stars and your comment, or which tool you voted on and thumbs up or down;</li>
          <li>whether you used the website or the Android app, and the date;</li>
          <li>
            your account ID if you are logged in, or, for guests, a one-way code made from your
            network (IP) address, so that a person can rate only once a day. The address itself is
            not saved.
          </li>
        </ul>
        <p>
          A vote never contains your resume, its text, the job description or the tool&rsquo;s
          result. Please don&rsquo;t write personal details in a comment. Only the admin can read
          feedback, and it is never shown publicly. Feedback from an account is deleted when the
          account is deleted.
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
        <p>
          To keep the free AI tools available to everyone, each person has a daily limit. For
          logged-in users we count requests against the account; for visitors we count them against
          a one-way hash of the IP address, so the address itself is not stored. These counts are
          deleted after about a week.
        </p>
      </section>

      <section className="card policy">
        <h2>Error reports</h2>
        <p>
          When something breaks on our server, such as an AI provider failing or a bug in our code,
          the server sends an error report to{" "}
          <a href="https://sentry.io/privacy/" target="_blank" rel="noopener noreferrer">
            Sentry
          </a>
          , a service that helps us find and fix the problem. A report contains the kind of error,
          the place in our code where it happened, the time, and the address of the page or tool
          that was used.
        </p>
        <ul>
          <li>
            Reports never contain your resume, its text, the job description, your email address,
            your name, your login or your account ID.
          </li>
          <li>
            Before a report is sent, our server removes the request itself, masks anything that
            looks like an email address, a file name or a key, and shortens every message.
          </li>
          <li>
            Reports are sent only when an error happens, not for normal use. Sentry keeps them for
            a limited time under its own privacy policy, linked above.
          </li>
        </ul>
      </section>

      <section className="card policy">
        <h2>Your choices</h2>
        <ul>
          <li>
            Use the tools without an account, and nothing about you is stored by us, apart from
            feedback you choose to give.
          </li>
          <li>Delete single results or all of your history from the History page.</li>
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
