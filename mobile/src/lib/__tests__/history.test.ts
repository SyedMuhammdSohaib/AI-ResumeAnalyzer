import { jobFromDescription } from "@/lib/history";

// history.ts imports the Supabase client; tests never talk to a real account.
jest.mock("@/lib/supabase", () => ({ supabase: null }));

describe("jobFromDescription", () => {
  it("uses the first line of the job post", () => {
    expect(jobFromDescription("Frontend Developer\nWe are hiring...")).toBe(
      "Frontend Developer",
    );
  });

  it("skips empty lines and trims spaces", () => {
    expect(jobFromDescription("\n\n   \n  Data Analyst – Lahore  \nDetails")).toBe(
      "Data Analyst – Lahore",
    );
  });

  it("handles Windows line endings", () => {
    expect(jobFromDescription("QA Engineer\r\nRemote")).toBe("QA Engineer");
  });

  it("returns undefined when there is no text", () => {
    expect(jobFromDescription("")).toBeUndefined();
    expect(jobFromDescription("  \n \n")).toBeUndefined();
  });

  it("keeps a 60-character line as it is", () => {
    const line = "a".repeat(60);
    expect(jobFromDescription(line)).toBe(line);
  });

  it("shortens a longer line to 57 characters and an ellipsis", () => {
    const title = jobFromDescription("b".repeat(80));
    expect(title).toBe(`${"b".repeat(57)}…`);
    expect(title).toHaveLength(58);
  });
});
