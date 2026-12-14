// Admin dashboard API (backend /admin routes). Every call sends the user's login token;
// the backend decides who is an admin.
import { requestApi } from "./api";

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

export async function isAdmin(token: string): Promise<boolean> {
  try {
    return (await requestApi<{ admin: boolean }>("/admin/me", token)).admin;
  } catch {
    return false;
  }
}

export const getOverview = (token: string) => requestApi<AdminOverview>("/admin/overview", token);

export const getUserHistory = (token: string, userId: string) =>
  requestApi<AdminHistoryRow[]>(`/admin/users/${userId}/history`, token);

export const setBlocked = (token: string, userId: string, blocked: boolean) =>
  requestApi<{ blocked: boolean }>(`/admin/users/${userId}/block`, token, {
    method: "POST",
    body: { blocked },
  });

export const deleteUser = (token: string, userId: string) =>
  requestApi<{ deleted: boolean }>(`/admin/users/${userId}`, token, { method: "DELETE" });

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

export const getModels = (token: string) => requestApi<ModelSettings>("/admin/models", token);

export const saveModels = (token: string, order: string[], disabled: string[]) =>
  requestApi<ModelSettings>("/admin/models", token, { method: "PUT", body: { order, disabled } });

export const checkModels = (token: string) =>
  requestApi<ModelCheck[]>("/admin/models/check", token, { method: "POST" });
