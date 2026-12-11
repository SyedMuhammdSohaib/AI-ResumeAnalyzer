// "Resume checklist" on Home: up to 5 fixes from the latest analysis. Ticks are saved on
// this device per analysis, so a new scan starts a fresh list.
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ResumeAnalysis } from "@web/types";

export const CHECKLIST_SIZE = 5;
const STORAGE_PREFIX = "resume-analyzer-checklist-v1:";
// Only the checklist of the latest analysis matters; older ones are removed.
const LAST_KEY = "resume-analyzer-checklist-v1-last";

export type ChecklistItem = {
  /** Position in the list; the key ticks are saved under. */
  id: string;
  text: string;
  source: "Suggestion" | "Weak spot";
};

/** Suggestions first (they say what to do), then weaknesses to fill up to 5. */
export function buildChecklist(result: ResumeAnalysis): ChecklistItem[] {
  const seen = new Set<string>();
  const items: ChecklistItem[] = [];
  const add = (text: string, source: ChecklistItem["source"]) => {
    const clean = text.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key) || items.length >= CHECKLIST_SIZE) return;
    seen.add(key);
    items.push({ id: String(items.length), text: clean, source });
  };
  (result.suggestions ?? []).forEach((s) => add(s, "Suggestion"));
  (result.weaknesses ?? []).forEach((w) => add(w, "Weak spot"));
  return items;
}

/** Ticked item ids for one analysis. */
export async function loadTicks(analysisId: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_PREFIX + analysisId);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export async function saveTicks(
  analysisId: string,
  ids: string[],
): Promise<void> {
  try {
    const last = await AsyncStorage.getItem(LAST_KEY);
    if (last && last !== analysisId)
      await AsyncStorage.removeItem(STORAGE_PREFIX + last);
    await AsyncStorage.multiSet([
      [STORAGE_PREFIX + analysisId, JSON.stringify(ids)],
      [LAST_KEY, analysisId],
    ]);
  } catch {
    // A tick that isn't saved only comes back unticked next time.
  }
}
