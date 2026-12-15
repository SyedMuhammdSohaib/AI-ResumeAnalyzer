import { scrubBreadcrumb, scrubEvent, scrubText, withoutQuery } from "../sentryScrub";

const EMAIL = "ali.khan@example.com";
const CV_LINE = "Senior Python developer at Secret Corp since 2019";
const FILE_NAME = "Ali_Khan_CV.pdf";
const JWT = "eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl";
const USER_ID = "bbbbbbbb-0000-4000-8000-000000000002";

describe("scrubText", () => {
  it("masks emails, file names and keys", () => {
    expect(scrubText(`Login failed for ${EMAIL}`)).toBe("Login failed for [email]");
    expect(scrubText(`Could not read ${FILE_NAME}`)).toBe("Could not read [file]");
    expect(scrubText(`Bearer ${JWT}`)).toBe("[key]");
    expect(scrubText("key gsk_abcdefghijklmnop")).toBe("key [key]");
    const spaced = scrubText("Could not read Ali Khan CV.docx");
    expect(spaced).not.toMatch(/Ali|Khan/);
  });

  it("cuts long text, such as a resume, to 160 characters", () => {
    expect(scrubText("x".repeat(1000)).length).toBeLessThanOrEqual(161);
  });
});

describe("withoutQuery", () => {
  it("drops the query and hash", () => {
    expect(withoutQuery(`https://x.supabase.co/rest/v1/history?user_id=eq.${USER_ID}#a`)).toBe(
      "https://x.supabase.co/rest/v1/history",
    );
    expect(withoutQuery(undefined)).toBeUndefined();
  });
});

describe("scrubBreadcrumb", () => {
  it("drops console logs and taps", () => {
    expect(scrubBreadcrumb({ category: "console", message: CV_LINE })).toBeNull();
    expect(scrubBreadcrumb({ category: "touch", message: FILE_NAME })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.click" })).toBeNull();
  });

  it("keeps a request's method, address and status, nothing else", () => {
    const crumb = scrubBreadcrumb({
      category: "xhr",
      data: {
        method: "POST",
        url: `https://api.example/analyze?email=${EMAIL}`,
        status_code: 502,
        request_body: CV_LINE,
        response_body_size: 10,
      },
    });
    expect(crumb?.data).toEqual({
      method: "POST",
      url: "https://api.example/analyze",
      status_code: 502,
    });
  });
});

describe("scrubEvent", () => {
  it("removes the user, request and extra data, and masks messages", () => {
    const event = scrubEvent({
      user: { id: USER_ID, email: EMAIL },
      request: { headers: { Authorization: `Bearer ${JWT}` } },
      extra: { resume: CV_LINE },
      message: `Upload failed for ${EMAIL}`,
      exception: {
        values: [
          {
            value: `Could not read ${FILE_NAME}: ${"x".repeat(200)} ${CV_LINE}`,
            stacktrace: { frames: [{ vars: { text: CV_LINE } }] },
          },
        ],
      },
      breadcrumbs: [
        { category: "console", message: CV_LINE },
        { category: "navigation", data: { from: "/home", to: "/history" } },
      ],
    });

    const sent = JSON.stringify(event);
    for (const secret of [EMAIL, CV_LINE, FILE_NAME, JWT, USER_ID]) {
      expect(sent).not.toContain(secret);
    }
    expect(event.message).toBe("Upload failed for [email]");
    expect(event.exception?.values?.[0].value).toMatch(/^Could not read \[file\]: x+…$/);
    expect(event.breadcrumbs).toEqual([
      { category: "navigation", data: { from: "/home", to: "/history" } },
    ]);
  });
});
