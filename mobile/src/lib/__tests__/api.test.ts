import { API_BASE, OFFLINE_ERROR, fileError, getUsage, postApi } from "@/lib/api";

// The login token comes from Supabase. Each test sets the session it needs.
const mockGetSession = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: () => mockGetSession() } },
}));

const fetchMock = jest.fn();

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  mockGetSession.mockResolvedValue({ data: { session: null } });
});

describe("fileError", () => {
  it("accepts PDF and DOCX files, in any letter case", () => {
    expect(fileError({ name: "cv.pdf", size: 1000 })).toBeNull();
    expect(fileError({ name: "CV.DOCX" })).toBeNull();
  });

  it("explains that old .doc files are not supported", () => {
    expect(fileError({ name: "cv.doc" })).toMatch(/Old Word \(\.doc\)/);
  });

  it("rejects other file types", () => {
    expect(fileError({ name: "cv.txt" })).toBe(
      "Only PDF and Word (.docx) files are supported.",
    );
  });

  it("allows exactly 5 MB but not more", () => {
    const fiveMb = 5 * 1024 * 1024;
    expect(fileError({ name: "cv.pdf", size: fiveMb })).toBeNull();
    expect(fileError({ name: "cv.pdf", size: fiveMb + 1 })).toBe(
      "File is too large (max 5 MB).",
    );
  });
});

describe("getUsage", () => {
  const usage = { limit: 3, used: 1, remaining: 2, guest: false };

  it("sends the login token when the user is logged in", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { access_token: "abc" } } });
    fetchMock.mockResolvedValue(jsonResponse(200, usage));

    await expect(getUsage()).resolves.toEqual(usage);
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE}/usage`, {
      headers: { Authorization: "Bearer abc" },
    });
  });

  it("sends no token for a guest", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ...usage, guest: true }));

    await getUsage();
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE}/usage`, { headers: {} });
  });

  it("keeps the real reason when the server cannot be reached", async () => {
    fetchMock.mockRejectedValue(new Error("Network request failed"));

    await expect(getUsage()).rejects.toThrow(
      `${OFFLINE_ERROR} (Network request failed)`,
    );
  });

  it("shows the backend's own error message", async () => {
    fetchMock.mockResolvedValue(jsonResponse(429, { detail: "Daily limit reached." }));

    await expect(getUsage()).rejects.toThrow("Daily limit reached.");
  });

  it("reads the first message of a validation error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, { detail: [{ msg: "Field required" }, { msg: "Other" }] }),
    );

    await expect(getUsage()).rejects.toThrow("Field required");
  });

  it("falls back to the status code when the error is not JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    } as unknown as Response);

    await expect(getUsage()).rejects.toThrow("Request failed (502).");
  });
});

describe("postApi", () => {
  it("sends an object as JSON with the login token", async () => {
    mockGetSession.mockResolvedValue({ data: { session: { access_token: "abc" } } });
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }));

    await expect(postApi("/improve", { text: "hi" })).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE}/improve`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer abc" },
      body: JSON.stringify({ text: "hi" }),
    });
  });

  it("lets fetch set the header itself for a form", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    const form = new FormData();

    await postApi("/analyze", form);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers).toEqual({});
    expect(init.body).toBe(form);
  });
});
