// Design tokens, taken from the inline styles in mobile/design/design/*.html.
// Every screen takes its colors, fonts, sizes, radii and spacing from here.

export const colors = {
  // Backgrounds
  bg: "#0b1020",
  surface: "#131a30", // cards, inputs
  surfaceSunken: "#10172c", // upload drop zone
  navBg: "#0e1427", // bottom tab bar
  navBorder: "#1d2644",

  // Borders
  border: "#243052",
  borderStrong: "#2c3a63", // outline buttons, language chips
  dashed: "#34457a", // upload drop zone

  // Text
  text: "#e8ecf7",
  white: "#ffffff",
  label: "#c3cbe2", // form labels, list text
  muted: "#9aa4c0",
  placeholder: "#7d88a8",
  link: "#8fb0ff",
  lineText: "#d6dcef",

  // Accent (blue)
  accent: "#5b8cff",
  onAccent: "#0b1020", // text on accent buttons
  accentSoft: "#1c2a55", // icon tiles, selected chips, skill chips
  accentText: "#b9ccff", // text on accentSoft, outline accent button

  // Status
  green: "#3ccf91",
  greenSoft: "#10213a", // "After" box
  greenBorder: "#1f4a3c",
  red: "#ff8a7a",
  amber: "#f5a524",
  amberSoft: "#2e2412", // missing-keyword chips
  amberText: "#f7c56b",
  track: "#1f2a4a", // empty part of rings and bars

  // Score badges on Home (mobile/design/HomeNew.html)
  greenText: "#8ee6bd",
  greenBadge: "#123026",

  menuLabel: "#8b95b3", // small caps labels, meta text
  logout: "#ff9d90", // Log out and Delete buttons

  // Admin dashboard (mobile/design/Admin.html)
  chartBar: "#2f4580", // sign-up bars before today
  dangerBg: "#2a1416", // "Block" button
  dangerBorder: "#5a2a2a",
  blockedBg: "#3a1a1a", // "Blocked" tag

  // Home (mobile/design/HomeNew.html)
  tipBg: "#1d1a12", // "Tip of the day" card
  tipBorder: "#4a3b16",
  tipBody: "#d9c79c",
  purpleSoft: "#2a1d3f", // "Roadmap" quick action
  purpleText: "#c9b3ff",

  // Google button
  googleBg: "#ffffff",
  googleText: "#1a1f2e",

  // Older names still used by screens that are not restyled yet.
  panel: "#131a30",
  accent2: "#8fb0ff",
} as const;

// Custom fonts: React Native needs one font family per weight (fontWeight is ignored).
export const fonts = {
  heading: "SpaceGrotesk_700Bold",
  headingSemibold: "SpaceGrotesk_600SemiBold",
  headingMedium: "SpaceGrotesk_500Medium",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemibold: "Inter_600SemiBold",
} as const;

export const fontSize = {
  xxs: 10, // tiny caps labels
  xs: 11, // tab labels, BEFORE/AFTER
  sm: 12, // hints, chips
  md: 13, // labels, list text
  base: 14, // body
  lg: 15, // inputs, card titles
  xl: 16, // primary buttons
  h3: 17, // logo text
  h2: 22, // screen titles, job match %
  h1: 24, // home title
  tabTitle: 26, // Tools / History / Profile titles
  score: 32, // ATS score, login headline
} as const;

export const lineHeight = {
  sm: 15,
  md: 17,
  base: 19,
  lg: 20,
  headline: 36,
} as const;

export const radius = {
  sm: 10, // small buttons
  md: 12, // icon tiles, buttons
  lg: 14, // inputs, chips
  xl: 16, // primary button, tool tiles
  xxl: 18, // cards
  card: 20, // big cards
  pill: 999,
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  xxl: 14,
  card: 18,
  section: 22,
  screen: 20, // screen side padding
  screenLogin: 24,
} as const;

export const size = {
  touch: 44, // smallest tap target
  input: 50,
  googleButton: 52,
  primaryButton: 54,
  tabBar: 72, // bottom tab bar, without the phone's bottom inset
  tabPill: 56, // highlight behind the active tab's icon
  homeButton: 48, // "Analyze now" / "Change"
} as const;

/**
 * Color for a 0-100 score, as in the design's section bars: 80+ green, 70+ blue,
 * otherwise amber; red below 50.
 */
export function scoreColor(score: number): string {
  if (score >= 80) return colors.green;
  if (score >= 70) return colors.accent;
  if (score >= 50) return colors.amber;
  return colors.red;
}
