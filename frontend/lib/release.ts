// The Android app's latest release on GitHub, for the /download page.
// .github/workflows/release-apk.yml uploads the APK under the same file name every time.

export const GITHUB_REPO = "SyedMuhammdSohaib/AI-ResumeAnalyzer";
export const APK_NAME = "AI-Resume-Analyzer.apk";
/** Always the newest release's APK, so the page needs no change per release. */
export const APK_URL = `https://github.com/${GITHUB_REPO}/releases/latest/download/${APK_NAME}`;
export const RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases`;

export type AppRelease = {
  /** The release tag, e.g. "v1.0.1". */
  tag: string;
  /** ISO date the release was published. */
  publishedAt: string;
  sizeBytes: number;
  /** The release's page on GitHub (notes and SHA-256 checksum). */
  pageUrl: string;
};

type GitHubRelease = {
  tag_name?: string;
  published_at?: string;
  html_url?: string;
  assets?: { name?: string; size?: number }[];
};

/**
 * The newest release that has the APK, or null when there is none yet or GitHub can't be
 * reached (the page then says the app is coming soon instead of showing a broken link).
 */
export async function latestRelease(fetchImpl: typeof fetch = fetch): Promise<AppRelease | null> {
  try {
    const response = await fetchImpl(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      // Ask GitHub at most once an hour (its API allows 60 requests an hour without a key).
      next: { revalidate: 3600 },
    } as RequestInit);
    if (!response.ok) return null;
    const release = (await response.json()) as GitHubRelease;
    const apk = release.assets?.find((a) => a.name === APK_NAME);
    if (!apk || !release.tag_name) return null;
    return {
      tag: release.tag_name,
      publishedAt: release.published_at ?? "",
      sizeBytes: apk.size ?? 0,
      pageUrl: release.html_url ?? RELEASES_URL,
    };
  } catch {
    return null;
  }
}

/** 31457280 -> "30 MB". */
export function formatSize(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

/** "2026-12-14T10:00:00Z" -> "December 14, 2026" (UTC, so it reads the same everywhere). */
export function formatReleaseDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
