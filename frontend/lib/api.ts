// Base URL of the backend API.
// Configure it per environment with NEXT_PUBLIC_API_URL
// (e.g. your Render URL in production). Falls back to local dev.
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export const MAX_FILE_SIZE_MB = 5;

export const OFFLINE_ERROR = `Could not reach the API at ${API_BASE}. Is the backend running?`;

export function fileSizeError(file: File): string | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".doc")) {
    return "Old Word (.doc) files are not supported. Save it as .docx or PDF and try again.";
  }
  if (!name.endsWith(".pdf") && !name.endsWith(".docx")) {
    return "Only PDF and Word (.docx) files are supported.";
  }
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    return `File is too large (max ${MAX_FILE_SIZE_MB} MB).`;
  }
  return null;
}

export async function readError(response: Response): Promise<string> {
  let detail = `Request failed (${response.status}).`;
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") detail = body.detail;
    else if (Array.isArray(body?.detail) && typeof body.detail[0]?.msg === "string") {
      detail = body.detail[0].msg;
    }
  } catch {
    /* non-JSON error body */
  }
  return detail;
}

// The logged-in user's token, sent with tool requests so the backend applies the
// logged-in daily limit instead of the guest one. Set by AuthProvider.
let loginToken: string | null = null;

export function setLoginToken(token: string | null): void {
  loginToken = token;
}

async function post(path: string, body: FormData | object): Promise<Response> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = isForm ? {} : { "Content-Type": "application/json" };
  if (loginToken) headers.Authorization = `Bearer ${loginToken}`;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      body: isForm ? body : JSON.stringify(body),
      headers,
    });
  } catch {
    throw new Error(OFFLINE_ERROR);
  }
  if (!response.ok) throw new Error(await readError(response));
  return response;
}

/** POST to the API and return parsed JSON, or throw an Error with a readable message. */
export async function postApi<T>(path: string, body: FormData | object): Promise<T> {
  return (await (await post(path, body)).json()) as T;
}

/** POST to the API and return the response body as a file (Blob). */
export async function postApiBlob(path: string, body: FormData | object): Promise<Blob> {
  return (await post(path, body)).blob();
}

/** Call an API route that needs the logged-in user's token, and return parsed JSON. */
export async function requestApi<T>(
  path: string,
  token: string,
  init: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: object } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? "GET",
      body: init.body ? JSON.stringify(init.body) : undefined,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  } catch {
    throw new Error(OFFLINE_ERROR);
  }
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}

/** Ask the browser to save a Blob as a file. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revoke later: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
