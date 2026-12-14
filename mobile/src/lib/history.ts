// Saved results. Mobile version of frontend/lib/history.ts.
// Logged out: kept on this device (AsyncStorage; localStorage on web).
// Logged in: kept in the user's Supabase account (table from supabase/history.sql),
// so the same history shows in the app and on the website.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { User } from "@supabase/supabase-js";

import type { InterviewPrep, ResumeAnalysis, SavedCoverLetter, SkillRoadmap } from "@web/types";
import { supabase } from "./supabase";

const STORAGE_KEY = "resume-analyzer-history-v1";
const MAX_LOCAL_ENTRIES = 30;
const MAX_ACCOUNT_ENTRIES = 100;
const TABLE = "history";

type Base = { id: string; createdAt: string; fileName: string };

export type HistoryEntry =
  | (Base & { kind: "analysis"; result: ResumeAnalysis })
  | (Base & { kind: "roadmap"; result: SkillRoadmap })
  | (Base & { kind: "interview"; result: InterviewPrep })
  | (Base & { kind: "cover_letter"; result: SavedCoverLetter });

export type NewHistoryEntry =
  | { kind: "analysis"; fileName: string; result: ResumeAnalysis }
  | { kind: "roadmap"; fileName: string; result: SkillRoadmap }
  | { kind: "interview"; fileName: string; result: InterviewPrep }
  | { kind: "cover_letter"; fileName: string; result: SavedCoverLetter };

/** First non-empty line of a job post, shortened: the title of a saved cover letter. */
export function jobFromDescription(jobDescription: string): string | undefined {
  const line = jobDescription
    .split("\n")
    .map((l) => l.trim())
    .find(Boolean);
  if (!line) return undefined;
  return line.length > 60 ? `${line.slice(0, 57)}…` : line;
}

type Row = {
  id: string;
  kind: HistoryEntry["kind"];
  file_name: string;
  result: HistoryEntry["result"];
  created_at: string;
};

function fromRow(row: Row): HistoryEntry {
  return {
    id: row.id,
    kind: row.kind,
    fileName: row.file_name,
    result: row.result,
    createdAt: row.created_at,
  } as HistoryEntry;
}

/** True when history for this user lives in their account rather than on the device. */
export function usesAccount(user: User | null): user is User {
  return supabase !== null && user !== null;
}

function accountError(error: { message: string; code?: string }): Error {
  // PostgREST reports a missing table as PGRST205 (or Postgres 42P01).
  if (error.code === "PGRST205" || error.code === "42P01") {
    return new Error("Account history is not set up yet (the history table is missing).");
  }
  return new Error(error.message);
}

// ---- This device ----

/** Newest first. Returns [] if the data is missing or unreadable. */
export async function loadLocalHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveLocal(entries: HistoryEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_LOCAL_ENTRIES)));
  } catch (err) {
    // History is a convenience: a failed save never breaks a tool.
    console.warn("Could not save history on this device:", err);
  }
}

async function addLocal(entry: NewHistoryEntry): Promise<void> {
  const full = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  } as HistoryEntry;
  await saveLocal([full, ...(await loadLocalHistory())]);
}

async function clearLocal(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

// ---- Account or device, depending on login ----

/** Newest first. Throws if the account history cannot be read. */
export async function loadHistory(user: User | null): Promise<HistoryEntry[]> {
  if (!usesAccount(user)) return loadLocalHistory();
  const { data, error } = await supabase!
    .from(TABLE)
    .select("id, kind, file_name, result, created_at")
    .order("created_at", { ascending: false })
    .limit(MAX_ACCOUNT_ENTRIES);
  if (error) throw accountError(error);
  return (data as Row[]).map(fromRow);
}

/** Saves a result. If the account save fails, keeps it on this device instead. */
export async function addHistory(user: User | null, entry: NewHistoryEntry): Promise<void> {
  if (usesAccount(user)) {
    const { error } = await supabase!
      .from(TABLE)
      .insert({ kind: entry.kind, file_name: entry.fileName, result: entry.result });
    if (!error) return;
    console.warn("Could not save history to the account, keeping it on this device:", error);
  }
  await addLocal(entry);
}

export async function removeHistory(user: User | null, id: string): Promise<void> {
  if (!usesAccount(user)) {
    await saveLocal((await loadLocalHistory()).filter((entry) => entry.id !== id));
    return;
  }
  const { error } = await supabase!.from(TABLE).delete().eq("id", id);
  if (error) throw accountError(error);
}

export async function clearHistory(user: User | null): Promise<void> {
  if (!usesAccount(user)) {
    await clearLocal();
    return;
  }
  const { error } = await supabase!.from(TABLE).delete().eq("user_id", user.id);
  if (error) throw accountError(error);
}

/** Copies results saved on this device into the account, then removes them locally. */
export async function moveLocalHistoryToAccount(user: User): Promise<number> {
  const local = await loadLocalHistory();
  if (!local.length || !supabase) return 0;
  const { error } = await supabase.from(TABLE).insert(
    local.map((entry) => ({
      kind: entry.kind,
      file_name: entry.fileName,
      result: entry.result,
      created_at: entry.createdAt,
    })),
  );
  if (error) throw accountError(error);
  await clearLocal();
  return local.length;
}
