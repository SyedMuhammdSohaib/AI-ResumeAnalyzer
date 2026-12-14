import type { Metadata } from "next";
import Link from "next/link";

import {
  APK_URL,
  RELEASES_URL,
  formatReleaseDate,
  formatSize,
  latestRelease,
} from "@/lib/release";

export const metadata: Metadata = {
  title: "Android App · AI Resume Analyzer",
  description: "Download the free AI Resume Analyzer app for Android and install it in a minute.",
};

// Look for a new release at most once an hour.
export const revalidate = 3600;

const SCREENSHOTS = [
  { file: "login", caption: "Log in", alt: "Login screen with email and Google sign-in" },
  { file: "home", caption: "Home", alt: "Home screen for uploading a resume" },
  { file: "tools", caption: "Tools", alt: "List of the AI tools" },
  { file: "results", caption: "Results", alt: "ATS score and feedback for a resume" },
  { file: "history", caption: "History", alt: "Saved results in History" },
];

export default async function DownloadPage() {
  const release = await latestRelease();

  return (
    <main className="page">
      <header className="hero">
        <span className="badge">Android app</span>
        <h1>AI Resume Analyzer for Android</h1>
        <p>
          Every tool from this website on your phone: upload a resume from your files, get the ATS
          score and feedback, and keep your history. Free, with no ads.
        </p>

        {release ? (
          <div className="download-box">
            <a className="primary download-button" href={APK_URL} download>
              Download the APK
            </a>
            <p className="muted download-meta">
              Version {release.tag} · {formatSize(release.sizeBytes)}
              {release.publishedAt && ` · ${formatReleaseDate(release.publishedAt)}`} · Android 7.0
              or newer ·{" "}
              <a
                className="text-link"
                href={release.pageUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Release notes
              </a>
            </p>
          </div>
        ) : (
          <div className="download-box">
            <p className="download-soon">
              The Android app is coming soon. Until then, every tool works right here on the
              website.
            </p>
          </div>
        )}
      </header>

      <section className="download-shots" aria-label="App screenshots">
        {SCREENSHOTS.map((shot) => (
          <figure key={shot.file}>
            <img
              src={`/screenshots/${shot.file}.jpg`}
              alt={shot.alt}
              width={400}
              height={800}
              loading="lazy"
            />
            <figcaption>{shot.caption}</figcaption>
          </figure>
        ))}
      </section>

      <section className="card policy">
        <h2>How to install</h2>
        <p>
          The app is not on the Play Store yet, so Android asks you to allow it once. It takes about
          a minute:
        </p>
        <ol className="download-steps">
          <li>
            Open this page on your Android phone and tap <strong>Download the APK</strong>.
          </li>
          <li>
            When the download finishes, tap the file (or open it from <strong>Downloads</strong>).
          </li>
          <li>
            If Android says your browser is not allowed to install apps, tap{" "}
            <strong>Settings</strong>, turn on <strong>Allow from this source</strong>, then go
            back.
          </li>
          <li>
            Tap <strong>Install</strong>. If Google Play Protect says it doesn&rsquo;t recognise
            the developer, tap <strong>More details</strong> and then{" "}
            <strong>Install anyway</strong>. This happens with every app installed from outside the
            Play Store.
          </li>
          <li>Open the app and log in, or continue as a guest.</li>
        </ol>
      </section>

      <section className="card policy">
        <h2>Updates</h2>
        <p>
          Small fixes reach the app by themselves: open <strong>Profile</strong> and tap{" "}
          <strong>App version</strong> to check. When a bigger update needs a new APK, download it
          from this page again and install it over the old one. Your account and history stay.
        </p>
      </section>

      <section className="card policy">
        <h2>Is it safe?</h2>
        <ul>
          <li>
            Download the app only from this page or the project&rsquo;s{" "}
            <a className="text-link" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
              GitHub releases
            </a>
            . Each release lists the file&rsquo;s SHA-256 checksum, so you can check that it was
            not changed.
          </li>
          <li>
            The app asks for no special permissions. It only reads the resume file you choose.
          </li>
          <li>
            What the app collects and where it is kept is explained in the{" "}
            <Link href="/privacy" className="text-link">
              Privacy Policy
            </Link>
            .
          </li>
        </ul>
      </section>
    </main>
  );
}
