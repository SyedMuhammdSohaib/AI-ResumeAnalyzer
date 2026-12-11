// "Tip of the day" on Home. A different tip each day; "Next tip" steps through the rest.

export type Tip = { title: string; body: string };

export const TIPS: Tip[] = [
  {
    title: "Start every bullet with an action verb.",
    body: "Built, Led, Cut, Launched. Recruiters skim the first word of each line.",
  },
  {
    title: "Put a number in every project line.",
    body: 'Users, speed, accuracy or time saved. "Cut load time by 40%" beats "made it faster".',
  },
  {
    title: "Match the job post's words.",
    body: 'If it says "REST APIs", don\'t only write "backend". ATS looks for the exact terms.',
  },
  {
    title: "Keep it to one page.",
    body: "For entry-level roles, one tight page reads better than two loose ones.",
  },
  {
    title: "Put your best project first.",
    body: "Recruiters spend seconds on a resume. Lead with the work that fits the job best.",
  },
  {
    title: "Link to your work.",
    body: "A GitHub repo or a live demo proves a skill better than any line of text.",
  },
  {
    title: "Use a simple layout.",
    body: "Tables, columns and icons can confuse ATS. Plain headings and bullets read cleanly.",
  },
  {
    title: "Only list skills you can talk about.",
    body: "Every skill on the page is a possible interview question. Cut the ones you can't explain.",
  },
  {
    title: "Write a two-line summary.",
    body: 'Who you are and what you want next. Skip lines like "hard-working team player".',
  },
  {
    title: "Show results, not duties.",
    body: '"Responsible for testing" says little. "Found 30 bugs before launch" says a lot.',
  },
  {
    title: "Use standard section names.",
    body: 'ATS looks for "Experience", "Education" and "Skills". Creative names can hide them.',
  },
  {
    title: "Tailor it for each job.",
    body: "Reorder skills and projects so the ones the post asks for come first.",
  },
  {
    title: "Send it as a PDF.",
    body: "Unless the post asks for Word, a PDF keeps your layout the same on every screen.",
  },
  {
    title: "Proofread out loud.",
    body: "Reading aloud catches typos and clumsy lines that your eyes skip over.",
  },
  {
    title: "Use a professional email.",
    body: "firstname.lastname@ looks better than a nickname from school.",
  },
];

/** Today's tip: the same all day, a different one tomorrow (by local date). */
export function tipIndexForToday(now = new Date()): number {
  const day = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000,
  );
  return day % TIPS.length;
}
