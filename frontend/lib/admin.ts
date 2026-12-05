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
  kind: "analysis" | "roadmap" | "interview";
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

export interface ModelCheck {
  position: number;
  provider: string;
  model: string;
  status: "ok" | "limited" | "error";
  message: string;
  seconds: number;
}

export const checkModels = (token: string) =>
  requestApi<ModelCheck[]>("/admin/models/check", token, { method: "POST" });
