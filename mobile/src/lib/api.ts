// Mobile version of frontend/lib/api.ts.
// EXPO_PUBLIC_API_URL comes from mobile/.env and is inlined when the bundle is built,
// so restart `npx expo start` after changing it.
import { File } from "expo-file-system";

import { supabase } from "./supabase";

export const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export const MAX_FILE_SIZE_MB = 5;

export const OFFLINE_ERROR =
  `Could not reach the API at ${API_BASE}. Is the backend running, ` +
  "and is the phone on the same Wi-Fi as the PC?";

/**
 * A resume picked by the user. On Android/iOS it is copied into the app's cache under its
 * original name. On web, `webFile` holds the browser's own File (expo-file-system is not
 * available on web).
 */
export type PickedFile = {
  uri: string;
  name: string;
  size?: number;
  webFile?: Blob;
};

/** Same checks as the web app: PDF or DOCX only, at most 5 MB. */
export function fileError(file: {
  name: string;
  size?: number;
}): string | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".doc")) {
    return "Old Word (.doc) files are not supported. Save it as .docx or PDF and try again.";
  }
  if (!name.endsWith(".pdf") && !name.endsWith(".docx")) {
    return "Only PDF and Word (.docx) files are supported.";
  }
  if (file.size !== undefined && file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    return `File is too large (max ${MAX_FILE_SIZE_MB} MB).`;
  }
  return null;
}

/**
 * Adds the resume to a form. The backend reads the part's filename to tell PDF from DOCX.
 * - Web: the browser's File, sent by the browser's own fetch.
 * - Android/iOS: `fetch` is expo/fetch, which uploads expo-file-system File objects
 *   (not React Native's `{ uri, name, type }` objects); the filename is the File's name.
 */
export function appendResume(form: FormData, file: PickedFile): void {
  if (file.webFile) {
    form.append("file", file.webFile, file.name);
    return;
  }
  form.append("file", new File(file.uri) as unknown as Blob);
}

/** The resume fields every tool sends: file and, if given, the job description. */
export function resumeForm(file: PickedFile, jobDescription: string): FormData {
  const form = new FormData();
  appendResume(form, file);
  if (jobDescription.trim())
    form.append("job_description", jobDescription.trim());
  return form;
}

async function readError(response: Response): Promise<string> {
  let detail = `Request failed (${response.status}).`;
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") detail = body.detail;
    else if (
      Array.isArray(body?.detail) &&
      typeof body.detail[0]?.msg === "string"
    ) {
      detail = body.detail[0].msg;
    }
  } catch {
    /* non-JSON error body */
  }
  return detail;
}

/**
 * The logged-in user's token, sent with every tool request so the backend applies the
 * logged-in daily limit instead of the guest one. getSession() refreshes an expired
 * token first (e.g. after the app sat in the background), so the token is never stale.
 */
export async function currentAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function post(path: string, body: FormData | object): Promise<Response> {
  const isForm = body instanceof FormData;
  // For a form, fetch sets multipart/form-data with the boundary itself.
  const headers: Record<string, string> = isForm
    ? {}
    : { "Content-Type": "application/json" };
  const token = await currentAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers,
      body: isForm ? body : JSON.stringify(body),
    });
  } catch (err) {
    // Keep the real reason too: a file that cannot be read also ends up here.
    throw new Error(`${OFFLINE_ERROR} (${(err as Error).message})`);
  }
  if (!response.ok) throw new Error(await readError(response));
  return response;
}

/** POST to the API and return parsed JSON, or throw an Error with a readable message. */
export async function postApi<T>(
  path: string,
  body: FormData | object,
): Promise<T> {
  return (await (await post(path, body)).json()) as T;
}

/** POST to the API and return the response body as bytes (for .docx / .pdf files). */
export async function postApiBytes(
  path: string,
  body: FormData | object,
): Promise<Uint8Array> {
  return new Uint8Array(await (await post(path, body)).arrayBuffer());
}

/**
 * JSON request with an explicit login token, for the admin routes. The token is passed in
 * (the caller already holds it from useAuth).
 */
export async function requestApi<T>(
  path: string,
  token: string,
  options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: object } = {},
): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (options.body) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    // Keep the real reason too: a file that cannot be read also ends up here.
    throw new Error(`${OFFLINE_ERROR} (${(err as Error).message})`);
  }
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

/** Today's AI requests (backend GET /usage). limit null = no daily limit. */
export type UsageToday = {
  limit: number | null;
  /** null when the backend cannot read the count. */
  used: number | null;
  remaining: number | null;
  guest: boolean;
};

/** Reads today's AI requests for this user (or this phone, logged out). Uses none. */
export async function getUsage(): Promise<UsageToday> {
  const token = await currentAccessToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/usage`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (err) {
    throw new Error(`${OFFLINE_ERROR} (${(err as Error).message})`);
  }
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as UsageToday;
}
