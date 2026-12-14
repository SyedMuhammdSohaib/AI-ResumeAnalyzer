import { describe, expect, it, vi } from "vitest";

import { APK_NAME, formatReleaseDate, formatSize, latestRelease } from "@/lib/release";

function githubAnswer(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

const RELEASE = {
  tag_name: "v1.0.1",
  published_at: "2026-12-14T10:00:00Z",
  html_url: "https://github.com/example/releases/tag/v1.0.1",
  assets: [
    { name: `${APK_NAME}.sha256`, size: 65 },
    { name: APK_NAME, size: 31457280 },
  ],
};

describe("latestRelease", () => {
  it("reads the tag, date, page and the APK's size", async () => {
    const fetchMock = githubAnswer(RELEASE);

    await expect(latestRelease(fetchMock)).resolves.toEqual({
      tag: "v1.0.1",
      publishedAt: "2026-12-14T10:00:00Z",
      sizeBytes: 31457280,
      pageUrl: "https://github.com/example/releases/tag/v1.0.1",
    });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/releases\/latest$/);
  });

  it("is null when there is no release yet (GitHub answers 404)", async () => {
    await expect(latestRelease(githubAnswer({ message: "Not Found" }, 404))).resolves.toBeNull();
  });

  it("is null when the release has no APK", async () => {
    await expect(latestRelease(githubAnswer({ ...RELEASE, assets: [] }))).resolves.toBeNull();
  });

  it("is null when GitHub can't be reached", async () => {
    const offline = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(latestRelease(offline)).resolves.toBeNull();
  });
});

describe("formatting", () => {
  it("shows the size in whole megabytes, at least 1", () => {
    expect(formatSize(31457280)).toBe("30 MB");
    expect(formatSize(1000)).toBe("1 MB");
  });

  it("shows the date in words, in UTC", () => {
    expect(formatReleaseDate("2026-12-14T23:30:00Z")).toBe("December 14, 2026");
    expect(formatReleaseDate("not a date")).toBe("");
  });
});
