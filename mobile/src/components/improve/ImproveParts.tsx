// Auto-Improve pieces, after mobile/design/AutoImprove.html: a Before/After card per
// line and the "Get the improved CV" card.
import * as Clipboard from "expo-clipboard";
import { Check, Copy } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { ImprovedLine } from "@web/types";

/** Copies text; the icon turns into a tick for a moment. */
export function useCopy(): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return [
    copied,
    async (text: string) => {
      await Clipboard.setStringAsync(text);
      setCopied(true);
    },
  ];
}

export function LineCard({ line }: { line: ImprovedLine }) {
  const [copied, copy] = useCopy();
  return (
    <View style={styles.card}>
      <View style={styles.before}>
        <Text style={[styles.tag, styles.beforeTag]}>BEFORE</Text>
        <Text style={styles.beforeText}>{line.original}</Text>
      </View>
      <View style={styles.after}>
        <Text style={[styles.tag, styles.afterTag]}>AFTER</Text>
        <Text style={styles.afterText} selectable>
          {line.improved}
        </Text>
      </View>
      <View style={styles.footer}>
        <Text style={styles.reason}>{line.reason}</Text>
        <Pressable
          onPress={() => void copy(line.improved)}
          accessibilityRole="button"
          accessibilityLabel={copied ? "Copied" : "Copy improved line"}
          style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
        >
          {copied ? (
            <Check size={18} color={colors.green} strokeWidth={2.2} />
          ) : (
            <Copy size={18} color={colors.text} strokeWidth={1.8} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

export type CvFormat = "docx" | "pdf";

export function CvCard({
  building,
  disabled,
  onDownload,
}: {
  building: CvFormat | null;
  disabled: boolean;
  onDownload: (format: CvFormat) => void;
}) {
  const off = disabled || building !== null;
  return (
    <View style={[styles.card, styles.cvCard]}>
      <Text style={styles.cvTitle} accessibilityRole="header">
        Get the improved CV
      </Text>
      <Text style={styles.reason}>
        {building
          ? "AI is rewriting your whole resume. This can take up to a minute…"
          : "Opens the share menu, so you can save it to Files, Drive or WhatsApp."}
      </Text>
      <View style={styles.cvButtons}>
        <Pressable
          onPress={() => onDownload("docx")}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off, busy: building === "docx" }}
          style={({ pressed }) => [
            styles.cvButton,
            styles.cvMain,
            off && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {building === "docx" ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={styles.cvMainText}>Download .docx</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => onDownload("pdf")}
          disabled={off}
          accessibilityRole="button"
          accessibilityLabel="Download PDF"
          accessibilityState={{ disabled: off, busy: building === "pdf" }}
          style={({ pressed }) => [
            styles.cvButton,
            styles.cvOutline,
            off && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          {building === "pdf" ? (
            <ActivityIndicator color={colors.accentText} />
          ) : (
            <Text style={styles.cvOutlineText}>PDF</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.xl,
  },
  before: { gap: space.sm },
  tag: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 0.8,
  },
  beforeTag: { color: colors.red },
  beforeText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
    textDecorationLine: "line-through",
  },
  after: {
    gap: space.sm,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: space.xl,
  },
  afterTag: { color: colors.green },
  afterText: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 20,
    color: colors.white,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.xl,
  },
  reason: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  copy: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },

  cvCard: { padding: space.card },
  cvTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  cvButtons: { flexDirection: "row", gap: space.lg },
  cvButton: {
    flex: 1,
    height: 50,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  cvMain: { backgroundColor: colors.accent },
  cvMainText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.onAccent,
  },
  cvOutline: { borderWidth: 1, borderColor: colors.accent },
  cvOutlineText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.accentText,
  },
});
