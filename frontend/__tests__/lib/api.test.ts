import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  API_BASE,
  OFFLINE_ERROR,
  fileSizeError,
  postApi,
  postApiBlob,
  readError,
  requestApi,
  setLoginToken,
} from "@/lib/api";

const fetchMock = vi.fn();

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fileOf(name: string, size = 1000): File {
  const file = new File(["x"], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setLoginToken(null);
});

afterEach(() => {
  setLoginToken(null);
});

describe("API_BASE", () => {
  it("comes from NEXT_PUBLIC_API_URL", () => {
    expect(API_BASE).toBe("http://api.test");
  });
});

describe("fileSizeError", () => {
  it("accepts PDF and DOCX files, in any letter case", () => {
    expect(fileSizeError(fileOf("cv.pdf"))).toBeNull();
    expect(fileSizeError(fileOf("CV.DOCX"))).toBeNull();
  });

  it("explains that old .doc files are not supported", () => {
    expect(fileSizeError(fileOf("cv.doc"))).toMatch(/Old Word \(\.doc\)/);
  });

  it("rejects other file types", () => {
    expect(fileSizeError(fileOf("cv.txt"))).toBe("Only PDF and Word (.docx) files are supported.");
  });

  it("allows exactly 5 MB but not more", () => {
    const fiveMb = 5 * 1024 * 1024;
    expect(fileSizeError(fileOf("cv.pdf", fiveMb))).toBeNull();
    expect(fileSizeError(fileOf("cv.pdf", fiveMb + 1))).toBe("File is too large (max 5 MB).");
  });
});

describe("readError", () => {
  it("uses the backend's own message", async () => {
    await expect(readError(jsonResponse(429, { detail: "Daily limit reached." }))).resolves.toBe(
      "Daily limit reached.",
    );
  });

  it("reads the first message of a validation error", async () => {
    const response = jsonResponse(422, { detail: [{ msg: "Field required" }, { msg: "Other" }] });
    await expect(readError(response)).resolves.toBe("Field required");
  });

  it("falls back to the status code when the body is not JSON", async () => {
    await expect(readError(new Response("<html>Bad gateway</html>", { status: 502 }))).resolves.toBe(
      "Request failed (502).",
    );
  });
});

describe("postApi", () => {
  it("sends an object as JSON", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }));

    await expect(postApi("/rewrite", { text: "hi" })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/rewrite", {
      method: "POST",
      body: JSON.stringify({ text: "hi" }),
      headers: { "Content-Type": "application/json" },
    });
  });

  it("sends the login token once the user is logged in", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    setLoginToken("abc");

    await postApi("/rewrite", { text: "hi" });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer abc");
  });

  it("lets the browser set the header itself for a form", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    const form = new FormData();

    await postApi("/analyze", form);
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers).toEqual({});
    expect(init.body).toBe(form);
  });

  it("says the backend cannot be reached when fetch fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(postApi("/analyze", new FormData())).rejects.toThrow(OFFLINE_ERROR);
  });

  it("shows the backend's error message", async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, { detail: "Could not read the file." }));

    await expect(postApi("/analyze", new FormData())).rejects.toThrow("Could not read the file.");
  });
});

describe("postApiBlob", () => {
  it("returns the file the backend sends", async () => {
    fetchMock.mockResolvedValue(new Response("docx bytes", { status: 200 }));

    const blob = await postApiBlob("/render-cv", { markdown: "# CV", format: "docx" });
    await expect(blob.text()).resolves.toBe("docx bytes");
  });
});

describe("requestApi", () => {
  it("sends the given token and no body for a GET", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { users: [] }));

    await expect(requestApi("/admin/overview", "admin-token")).resolves.toEqual({ users: [] });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/admin/overview", {
      method: "GET",
      body: undefined,
      headers: { Authorization: "Bearer admin-token" },
    });
  });

  it("sends a JSON body with the method given", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));

    await requestApi("/admin/models", "t", { method: "PUT", body: { order: ["a"] } });
    expect(fetchMock.mock.calls[0][1]).toEqual({
      method: "PUT",
      body: JSON.stringify({ order: ["a"] }),
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
    });
  });

  it("shows the backend's error message", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, { detail: "Admins only." }));

    await expect(requestApi("/admin/overview", "t")).rejects.toThrow("Admins only.");
  });
});
