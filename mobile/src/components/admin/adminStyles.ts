// Styles shared by the Admin tabs, after mobile/design/Admin.html.
import { StyleSheet } from "react-native";

import {
  colors,
  fonts,
  fontSize,
  lineHeight,
  radius,
  space,
} from "@/lib/theme";

/** Backend provider ids to the names people know. */
const PROVIDER_NAMES: Record<string, string> = {
  groq: "Groq",
  gemini: "Gemini",
  google: "Google",
  openrouter: "OpenRouter",
  openai: "OpenAI",
  email: "Email",
  github: "GitHub",
};

export function providerName(id: string): string {
  return (
    PROVIDER_NAMES[id.toLowerCase()] ?? id.charAt(0).toUpperCase() + id.slice(1)
  );
}

/** "8 Dec" for an ISO date or timestamp. A bare date ("2026-12-08") is read as local. */
export function shortDate(iso: string): string {
  const bare = /^\d{4}-\d{2}-\d{2}$/.exec(iso);
  const date = bare
    ? new Date(
        Number(iso.slice(0, 4)),
        Number(iso.slice(5, 7)) - 1,
        Number(iso.slice(8, 10)),
      )
    : new Date(iso);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "today", "yesterday" or "8 Dec". */
export function relativeDay(iso: string): string {
  const date = new Date(iso);
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round(
    (startOfDay(new Date()) - startOfDay(date)) / 86_400_000,
  );
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return shortDate(iso);
}

export const admin = StyleSheet.create({
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  section: { gap: space.xl },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.xl,
  },
  // User and model rows are a little tighter than the overview cards.
  rowCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: space.xxl,
    gap: space.lg,
  },
  cardTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  muted: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  intro: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.base,
    color: colors.muted,
  },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },

  // Buttons
  buttonRow: { flexDirection: "row", gap: space.lg },
  outlineButton: {
    flexGrow: 1,
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  outlineButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.text,
  },
  mainButton: {
    flexGrow: 1,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  mainButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.onAccent,
  },
  smallButton: {
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  smallButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
  dangerButton: {
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
  },
  dangerButtonText: { fontFamily: fonts.bodySemibold, color: colors.logout },

  // Small rounded tags ("ONLY YOU", "Blocked", "You")
  tag: {
    paddingVertical: 3,
    paddingHorizontal: space.md,
    borderRadius: 8,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
});
