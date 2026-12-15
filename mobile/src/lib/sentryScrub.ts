// Cleans error reports before they leave the phone, so Sentry never gets personal data:
// no resume text, no emails, no file names, no login tokens, no user id.
// Kept apart from monitoring.ts (which loads the Sentry SDK) so it is easy to test.

const MAX_TEXT = 160;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// "Ali_Khan_CV.pdf", "Ali Khan CV.docx": up to 3 capitalised words before the last part.
// (No "i" flag: it would make [A-Z] match every word.)
const FILE_NAME =
  /(?:\b[A-Z0-9][^\s/\\:'"()]*\s){0,3}[^\s/\\:'"()]{1,80}\.(?:[pP][dD][fF]|[dD][oO][cC][xX]?)\b/g;
// Groq / OpenAI / Google / Supabase keys, JWTs (Supabase login tokens) and Bearer headers.
const SECRET =
  /\b(?:gsk_|sk-|sk_|AIza|sb_secret_|sb_publishable_)[\w-]{8,}|\beyJ[\w-]+\.[\w-]+\.[\w-]+|\bBearer\s+[\w.-]+/g;

/** Mask keys, emails and file names, then keep at most MAX_TEXT characters. */
export function scrubText(text: string): string {
  let out = text.replace(SECRET, "[key]").replace(EMAIL, "[email]").replace(FILE_NAME, "[file]");
  if (out.length > MAX_TEXT) out = `${out.slice(0, MAX_TEXT)}…`;
  return out;
}

function scrub(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)]));
  }
  return value;
}

/** "https://x.supabase.co/rest/v1/history?user_id=eq.123" -> without the "?…" part. */
export function withoutQuery(url: unknown): unknown {
  return typeof url === "string" ? url.split(/[?#]/)[0] : url;
}

// Only these breadcrumb fields are kept; e.g. request/response bodies never are.
const SAFE_DATA_KEYS = ["method", "status_code", "url", "from", "to", "state", "reason"];

type Crumb = {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
};

/**
 * Keep what happened (screen changes, which request and its status), drop what was typed
 * or shown. Taps are dropped: their labels can show file names from History.
 */
export function scrubBreadcrumb<T extends object>(breadcrumb: T): T | null {
  const crumb = breadcrumb as Crumb;
  const category = crumb.category ?? "";
  if (category === "console" || category === "touch" || category.startsWith("ui.")) return null;
  if (crumb.message !== undefined) crumb.message = scrubText(String(crumb.message));
  if (crumb.data && typeof crumb.data === "object") {
    const kept: Record<string, unknown> = {};
    for (const key of SAFE_DATA_KEYS) {
      if (key in crumb.data) kept[key] = key === "url" ? withoutQuery(crumb.data[key]) : crumb.data[key];
    }
    crumb.data = scrub(kept) as Record<string, unknown>;
  }
  return breadcrumb;
}

type ReportEvent = {
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  message?: unknown;
  logentry?: unknown;
  exception?: {
    values?: { value?: string; stacktrace?: { frames?: { vars?: unknown }[] } }[];
  };
  breadcrumbs?: Crumb[];
};

/** Remove the user and request, mask every message, and clean the breadcrumbs. */
export function scrubEvent<T extends object>(report: T): T {
  const event = report as ReportEvent;
  delete event.user;
  delete event.request;
  delete event.extra;
  if (event.message !== undefined) event.message = scrub(event.message);
  if (event.logentry !== undefined) event.logentry = scrub(event.logentry);
  for (const exception of event.exception?.values ?? []) {
    // The app's own error messages ("Could not reach the server…") help find the bug;
    // they are masked and cut short like everything else.
    if (exception.value !== undefined) exception.value = scrubText(exception.value);
    for (const frame of exception.stacktrace?.frames ?? []) delete frame.vars;
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map((crumb) => scrubBreadcrumb(crumb))
      .filter((crumb): crumb is Crumb => crumb !== null);
  }
  return report;
}
