// History while logged out (or without Supabase): kept in this browser's localStorage.
import type { User } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import {
  addHistory,
  clearHistory,
  jobFromDescription,
  loadHistory,
  loadLocalHistory,
  removeHistory,
  usesAccount,
  type NewHistoryEntry,
} from "@/lib/history";

// No Supabase: accounts are not set up.
vi.mock("@/lib/supabase", () => ({ supabase: null }));

const KEY = "resume-analyzer-history-v1";
const user = { id: "u1" } as User;

function roadmap(fileName: string): NewHistoryEntry {
  return {
    kind: "roadmap",
    fileName,
    result: { target_role: "Data Analyst", summary: "", skills: [] } as never,
  };
}

describe("jobFromDescription", () => {
  it("uses the first non-empty line, trimmed", () => {
    expect(jobFromDescription("\n  Frontend Developer  \nWe are hiring")).toBe(
      "Frontend Developer",
    );
  });

  it("returns undefined when there is no text", () => {
    expect(jobFromDescription("  \n ")).toBeUndefined();
  });

  it("shortens a line longer than 60 characters", () => {
    expect(jobFromDescription("a".repeat(80))).toBe(`${"a".repeat(57)}…`);
    expect(jobFromDescription("b".repeat(60))).toBe("b".repeat(60));
  });
});

describe("usesAccount", () => {
  it("is false without Supabase, even when logged in", () => {
    expect(usesAccount(user)).toBe(false);
    expect(usesAccount(null)).toBe(false);
  });
});

describe("history in this browser", () => {
  it("is empty at first", async () => {
    await expect(loadHistory(null)).resolves.toEqual([]);
  });

  it("saves results newest first, with an id and a date", async () => {
    await addHistory(null, roadmap("first.pdf"));
    await addHistory(null, roadmap("second.pdf"));

    const entries = await loadHistory(null);
    expect(entries.map((e) => e.fileName)).toEqual(["second.pdf", "first.pdf"]);
    expect(entries[0].id).toEqual(expect.any(String));
    expect(entries[0].id).not.toBe(entries[1].id);
    expect(Number.isNaN(Date.parse(entries[0].createdAt))).toBe(false);
  });

  it("keeps only the newest 30", async () => {
    for (let i = 1; i <= 32; i++) await addHistory(null, roadmap(`cv-${i}.pdf`));

    const entries = loadLocalHistory();
    expect(entries).toHaveLength(30);
    expect(entries[0].fileName).toBe("cv-32.pdf");
    expect(entries.at(-1)?.fileName).toBe("cv-3.pdf");
  });

  it("removes one entry", async () => {
    await addHistory(null, roadmap("keep.pdf"));
    await addHistory(null, roadmap("remove.pdf"));
    const [toRemove] = loadLocalHistory();

    await removeHistory(null, toRemove.id);
    expect(loadLocalHistory().map((e) => e.fileName)).toEqual(["keep.pdf"]);
  });

  it("clears everything", async () => {
    await addHistory(null, roadmap("a.pdf"));
    await clearHistory(null);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("returns an empty list for unreadable or wrong data", () => {
    window.localStorage.setItem(KEY, "{not json");
    expect(loadLocalHistory()).toEqual([]);

    window.localStorage.setItem(KEY, JSON.stringify({ not: "a list" }));
    expect(loadLocalHistory()).toEqual([]);
  });

  it("does not crash when the browser blocks storage", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    await expect(addHistory(null, roadmap("a.pdf"))).resolves.toBeUndefined();
  });
});
