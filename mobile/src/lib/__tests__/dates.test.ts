import { historyDate } from "@/lib/dates";

// Dates are built with the local-time constructor, as the app counts days in the
// phone's own time zone.
const now = new Date(2026, 11, 14, 9, 30); // 14 Dec 2026, 09:30

describe("historyDate", () => {
  it("says Today for any time earlier today", () => {
    expect(historyDate(new Date(2026, 11, 14, 0, 1).toISOString(), now)).toBe("Today");
  });

  it("says Today for a time later today", () => {
    expect(historyDate(new Date(2026, 11, 14, 23, 59).toISOString(), now)).toBe("Today");
  });

  it("says Yesterday for the day before, even just before midnight", () => {
    expect(historyDate(new Date(2026, 11, 13, 23, 59).toISOString(), now)).toBe(
      "Yesterday",
    );
  });

  it("shows day and month for an older date this year", () => {
    expect(historyDate(new Date(2026, 11, 9, 12).toISOString(), now)).toBe("9 Dec");
  });

  it("adds the year for a date in an earlier year", () => {
    expect(historyDate(new Date(2025, 11, 9, 12).toISOString(), now)).toBe("9 Dec 2025");
  });

  it("counts calendar days across a month end", () => {
    const firstOfMonth = new Date(2026, 11, 1, 8);
    expect(historyDate(new Date(2026, 10, 30, 22).toISOString(), firstOfMonth)).toBe(
      "Yesterday",
    );
  });
});
