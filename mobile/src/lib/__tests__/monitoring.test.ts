const mockInit = jest.fn();
const mockWrap = jest.fn((component: unknown) => ({ wrapped: component }));
const mockBreadcrumbs = jest.fn((options: unknown) => ({ name: "Breadcrumbs", options }));

jest.mock("@sentry/react-native", () => ({
  init: (...args: unknown[]) => mockInit(...args),
  wrap: (component: unknown) => mockWrap(component),
  breadcrumbsIntegration: (options: unknown) => mockBreadcrumbs(options),
}));

import { initSentry } from "../monitoring";

beforeEach(() => mockInit.mockClear());

describe("initSentry", () => {
  it("does nothing without a DSN", () => {
    expect(initSentry(null)).toBe(false);
    expect(initSentry("")).toBe(false);
    expect(mockInit).not.toHaveBeenCalled();
  });

  it("starts with personal data, screenshots, tracing and replays off", () => {
    expect(initSentry("https://public@sentry.example/1")).toBe(true);
    const options = mockInit.mock.calls[0][0];

    expect(options).toMatchObject({
      dsn: "https://public@sentry.example/1",
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      enableLogs: false,
      enableCaptureFailedRequests: false,
    });
    // Setting these at all (even to 0) turns the feature on.
    for (const key of [
      "tracesSampleRate",
      "tracesSampler",
      "profilesSampleRate",
      "replaysSessionSampleRate",
      "replaysOnErrorSampleRate",
    ]) {
      expect(options).not.toHaveProperty(key);
    }
    expect(mockBreadcrumbs).toHaveBeenCalledWith({ console: false, sentry: false });
  });

  it("cleans every event and breadcrumb before sending", () => {
    initSentry("https://public@sentry.example/1");
    const { beforeSend, beforeBreadcrumb } = mockInit.mock.calls[0][0];

    const event = beforeSend({ user: { email: "a@b.co" }, message: "for a@b.co" });
    expect(event).toEqual({ message: "for [email]" });
    expect(beforeBreadcrumb({ category: "console", message: "resume text" })).toBeNull();
  });
});
