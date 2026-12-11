// Styles shared by the Home cards (mobile/design/HomeNew.html).
import { StyleSheet } from "react-native";

import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";

export const home = StyleSheet.create({
  pressed: { opacity: 0.75 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: space.card,
    gap: space.xxl,
  },
  // The two big top cards (score / new user) are a little rounder.
  heroCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    padding: space.card,
    gap: 16,
  },
  sectionTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  muted: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  error: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.red },
  tag: {
    alignSelf: "flex-start",
    paddingVertical: 3,
    paddingHorizontal: space.md,
    borderRadius: 8,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },

  buttonRow: { flexDirection: "row", gap: space.lg },
  mainButton: {
    flexGrow: 1,
    height: size.homeButton,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  mainButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.onAccent,
  },
  outlineButton: {
    height: size.homeButton,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  outlineButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    color: colors.text,
  },
});
