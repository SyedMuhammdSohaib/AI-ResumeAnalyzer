// History while logged in: kept in the user's Supabase account (the "history" table).
import type { User } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addHistory,
  clearHistory,
  loadHistory,
  loadLocalHistory,
  moveLocalHistoryToAccount,
  removeHistory,
  usesAccount,
  type NewHistoryEntry,
} from "@/lib/history";

// A fake Supabase query builder. Every query ends with `result`.
const db = vi.hoisted(() => {
  const state = { result: { data: null as unknown, error: null as unknown } };
  const builder = {
    select: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => Promise.resolve(state.result)),
    insert: vi.fn(() => Promise.resolve(state.result)),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => Promise.resolve(state.result)),
  };
  return { state, builder, from: vi.fn(() => builder) };
});
vi.mock("@/lib/supabase", () => ({ supabase: { from: db.from } }));

const user = { id: "user-1" } as User;
const entry: NewHistoryEntry = {
  kind: "cover_letter",
  fileName: "cv.pdf",
  result: { cover_letter: "Dear team,", job: "QA Engineer" } as never,
};

beforeEach(() => {
  vi.clearAllMocks();
  db.state.result = { data: null, error: null };
});

describe("history in the account", () => {
  it("is used when Supabase is set up and the user is logged in", () => {
    expect(usesAccount(user)).toBe(true);
    expect(usesAccount(null)).toBe(false);
  });

  it("loads the newest 100 rows and renames the columns", async () => {
    db.state.result = {
      data: [
        { id: "r1", kind: "analysis", file_name: "cv.pdf", result: { ats_score: 80 }, created_at: "2026-12-14T10:00:00Z" },
      ],
      error: null,
    };

    await expect(loadHistory(user)).resolves.toEqual([
      { id: "r1", kind: "analysis", fileName: "cv.pdf", result: { ats_score: 80 }, createdAt: "2026-12-14T10:00:00Z" },
    ]);
    expect(db.from).toHaveBeenCalledWith("history");
    expect(db.builder.order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(db.builder.limit).toHaveBeenCalledWith(100);
  });

  it("explains a missing history table", async () => {
    db.state.result = { data: null, error: { code: "PGRST205", message: "relation not found" } };

    await expect(loadHistory(user)).rejects.toThrow(
      "Account history is not set up yet (the history table is missing).",
    );
  });

  it("passes on other database errors", async () => {
    db.state.result = { data: null, error: { code: "42501", message: "permission denied" } };

    await expect(removeHistory(user, "r1")).rejects.toThrow("permission denied");
  });

  it("saves a result to the account", async () => {
    await addHistory(user, entry);

    expect(db.builder.insert).toHaveBeenCalledWith({
      kind: "cover_letter",
      file_name: "cv.pdf",
      result: { cover_letter: "Dear team,", job: "QA Engineer" },
    });
    expect(loadLocalHistory()).toEqual([]);
  });

  it("keeps the result in this browser when the account save fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    db.state.result = { data: null, error: { message: "offline" } };

    await addHistory(user, entry);
    expect(loadLocalHistory().map((e) => e.fileName)).toEqual(["cv.pdf"]);
  });

  it("deletes one row, or all of the user's rows", async () => {
    await removeHistory(user, "r1");
    expect(db.builder.eq).toHaveBeenLastCalledWith("id", "r1");

    await clearHistory(user);
    expect(db.builder.eq).toHaveBeenLastCalledWith("user_id", "user-1");
  });

  it("moves results saved in this browser into the account", async () => {
    window.localStorage.setItem(
      "resume-analyzer-history-v1",
      JSON.stringify([
        { id: "l1", kind: "roadmap", fileName: "a.pdf", result: {}, createdAt: "2026-12-01T00:00:00Z" },
      ]),
    );

    await expect(moveLocalHistoryToAccount(user)).resolves.toBe(1);
    expect(db.builder.insert).toHaveBeenCalledWith([
      { kind: "roadmap", file_name: "a.pdf", result: {}, created_at: "2026-12-01T00:00:00Z" },
    ]);
    expect(loadLocalHistory()).toEqual([]);
  });

  it("keeps browser results when the move fails", async () => {
    window.localStorage.setItem(
      "resume-analyzer-history-v1",
      JSON.stringify([{ id: "l1", kind: "roadmap", fileName: "a.pdf", result: {}, createdAt: "x" }]),
    );
    db.state.result = { data: null, error: { message: "network down" } };

    await expect(moveLocalHistoryToAccount(user)).rejects.toThrow("network down");
    expect(loadLocalHistory()).toHaveLength(1);
  });

  it("has nothing to move when the browser has no results", async () => {
    await expect(moveLocalHistoryToAccount(user)).resolves.toBe(0);
    expect(db.builder.insert).not.toHaveBeenCalled();
  });
});
