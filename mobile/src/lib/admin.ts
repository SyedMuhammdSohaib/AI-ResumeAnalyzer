// Admin dashboard API (backend /admin routes). Mobile copy of frontend/lib/admin.ts: the
// types are copied, not imported, because that file pulls in the web app's own api.ts.
// Every call sends the user's login token; the backend decides who is an admin
// (ADMIN_EMAILS in backend/.env), so hiding the menu item is only for looks.
import { useEffect, useRef, useState } from "react";

import { requestApi } from "./api";
import { useAuth } from "./auth";

export interface AdminUser {
  id: string;
  email: string | null;
  name: string | null;
  provider: string;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  blocked: boolean;
  results: number;
  last_result_at: string | null;
}

export interface AdminStats {
  total_users: number;
  new_7d: number;
  new_30d: number;
  active_7d: number;
  blocked: number;
  total_results: number;
  results_by_kind: Record<string, number>;
  providers: Record<string, number>;
  signups_by_day: { date: string; count: number }[];
}

export interface AdminOverview {
  generated_at: string;
  stats: AdminStats;
  users: AdminUser[];
}

export interface AdminHistoryRow {
  id: string;
  kind: "analysis" | "roadmap" | "interview" | "cover_letter";
  file_name: string;
  result: unknown;
  created_at: string;
}

export interface ModelUsage {
  requests_limit: number;
  requests_remaining: number;
  requests_reset: string;
  tokens_limit: number;
  tokens_remaining: number;
  tokens_reset: string;
}

export interface ModelCheck {
  id: string;
  provider: string;
  model: string;
  enabled: boolean;
  status: "ok" | "limited" | "error";
  message: string;
  seconds: number;
  usage: ModelUsage | null;
}

export interface ModelEntry {
  id: string;
  provider: string;
  model: string;
  enabled: boolean;
}

export interface ModelSettings {
  models: ModelEntry[];
  customized: boolean;
}

export async function isAdmin(token: string): Promise<boolean> {
  try {
    return (await requestApi<{ admin: boolean }>("/admin/me", token)).admin;
  } catch {
    return false;
  }
}

export const getOverview = (token: string) =>
  requestApi<AdminOverview>("/admin/overview", token);

export const getUserHistory = (token: string, userId: string) =>
  requestApi<AdminHistoryRow[]>(`/admin/users/${userId}/history`, token);

export const setBlocked = (token: string, userId: string, blocked: boolean) =>
  requestApi<{ blocked: boolean }>(`/admin/users/${userId}/block`, token, {
    method: "POST",
    body: { blocked },
  });

export const deleteUser = (token: string, userId: string) =>
  requestApi<{ deleted: boolean }>(`/admin/users/${userId}`, token, {
    method: "DELETE",
  });

export const getModels = (token: string) =>
  requestApi<ModelSettings>("/admin/models", token);

export const saveModels = (
  token: string,
  order: string[],
  disabled: string[],
) =>
  requestApi<ModelSettings>("/admin/models", token, {
    method: "PUT",
    body: { order, disabled },
  });

export const checkModels = (token: string) =>
  requestApi<ModelCheck[]>("/admin/models/check", token, { method: "POST" });

/**
 * Whether the logged-in user is an admin, asked once per login. False while asking, when
 * logged out, and whenever the backend can't be reached.
 */
export function useIsAdmin(): boolean {
  const { user, accessToken } = useAuth();
  const [admin, setAdmin] = useState(false);
  const userId = user?.id ?? null;
  // The token changes on every refresh; the answer doesn't, so ask again only per user.
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  useEffect(() => {
    const token = tokenRef.current;
    setAdmin(false);
    if (!userId || !token) return;
    let cancelled = false;
    isAdmin(token).then((answer) => !cancelled && setAdmin(answer));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return admin;
}
