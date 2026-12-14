import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import DownloadPage from "@/app/download/page";
import { APK_NAME, APK_URL } from "@/lib/release";

function stubGitHub(response: Response) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

describe("Android download page", () => {
  it("links to the newest APK and shows its version and size", async () => {
    stubGitHub(
      new Response(
        JSON.stringify({
          tag_name: "v1.0.1",
          published_at: "2026-12-14T10:00:00Z",
          html_url: "https://github.com/example/releases/tag/v1.0.1",
          assets: [{ name: APK_NAME, size: 31457280 }],
        }),
      ),
    );

    render(await DownloadPage());

    expect(screen.getByRole("link", { name: "Download the APK" })).toHaveAttribute(
      "href",
      APK_URL,
    );
    expect(screen.getByText(/Version v1\.0\.1 · 30 MB · December 14, 2026/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "How to install" })).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(5);
  });

  it("says coming soon, with no download link, before the first release", async () => {
    stubGitHub(new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }));

    render(await DownloadPage());

    expect(screen.getByText(/coming soon/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Download the APK" })).not.toBeInTheDocument();
  });
});
