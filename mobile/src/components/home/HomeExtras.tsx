// Smaller Home sections: quick actions, tip of the day, job match card, recent analyses.
import { router } from "expo-router";
import {
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Lightbulb,
  Loader,
  Mail,
  MessageCircle,
  Target,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import type { HistoryEntry } from "@/lib/history";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";
import { TIPS, tipIndexForToday } from "@/lib/tips";
import type { Tool } from "@/lib/tools";

import { home } from "./homeStyles";

type Analysis = Extract<HistoryEntry, { kind: "analysis" }>;

const ACTIONS: {
  label: string;
  href: Tool["href"];
  icon: LucideIcon;
  color: string;
  bg: string;
}[] = [
  {
    label: "Improve",
    href: "/auto-improve",
    icon: Loader,
    color: colors.link,
    bg: colors.accentSoft,
  },
  {
    label: "Cover letter",
    href: "/cover-letter",
    icon: Mail,
    color: colors.amberText,
    bg: colors.amberSoft,
  },
  {
    label: "Interview",
    href: "/interview-questions",
    icon: MessageCircle,
    color: colors.greenText,
    bg: colors.greenBadge,
  },
  {
    label: "Roadmap",
    href: "/skill-roadmap",
    icon: ChartNoAxesColumnIncreasing,
    color: colors.purpleText,
    bg: colors.purpleSoft,
  },
];

export function QuickActions() {
  return (
    <View style={styles.section}>
      <Text style={home.sectionTitle} accessibilityRole="header">
        Quick actions
      </Text>
      <View style={styles.actions}>
        {ACTIONS.map(({ label, href, icon: Icon, color, bg }) => (
          <Pressable
            key={href}
            onPress={() => router.navigate(href)}
            accessibilityRole="link"
            accessibilityLabel={label}
            style={({ pressed }) => [styles.action, pressed && home.pressed]}
          >
            <View style={[styles.actionIcon, { backgroundColor: bg }]}>
              <Icon size={24} color={color} strokeWidth={1.8} />
            </View>
            <Text style={styles.actionLabel} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function TipCard() {
  // Starts at today's tip; "Next tip" steps on. Tomorrow starts from a new one.
  const [index, setIndex] = useState(tipIndexForToday);
  const tip = TIPS[index % TIPS.length];
  return (
    <View style={styles.tip}>
      <View style={styles.tipHeader}>
        <View style={styles.tipLabel}>
          <Lightbulb size={16} color={colors.amberText} strokeWidth={1.9} />
          <Text style={styles.tipLabelText}>TIP OF THE DAY</Text>
        </View>
        <Pressable
          onPress={() => setIndex((i) => i + 1)}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => [styles.nextTip, pressed && home.pressed]}
        >
          <Text style={styles.nextTipText}>Next tip</Text>
        </Pressable>
      </View>
      <Text style={styles.tipTitle} accessibilityLiveRegion="polite">
        {tip.title}
      </Text>
      <Text style={styles.tipBody}>{tip.body}</Text>
    </View>
  );
}

export function JobMatchCard() {
  return (
    <Pressable
      onPress={() => router.navigate("/analyze")}
      accessibilityRole="link"
      style={({ pressed }) => [
        home.card,
        styles.jobCard,
        pressed && home.pressed,
      ]}
    >
      <View style={styles.jobIcon}>
        <Target size={24} color={colors.amberText} strokeWidth={1.8} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.jobTitle}>Found a job you like?</Text>
        <Text style={home.muted}>
          Paste the post to see your match % and missing keywords.
        </Text>
      </View>
      <ChevronRight size={18} color={colors.placeholder} strokeWidth={2} />
    </Pressable>
  );
}

/** Badge colors from the design: 80+ green, 70+ blue, otherwise amber. */
function badgeColors(score: number) {
  if (score >= 80)
    return { color: colors.greenText, backgroundColor: colors.greenBadge };
  if (score >= 70)
    return { color: colors.accentText, backgroundColor: colors.accentSoft };
  return { color: colors.amberText, backgroundColor: colors.amberSoft };
}

/** "Today", "Yesterday", or a short date such as "8 Dec". */
function when(iso: string): string {
  const date = new Date(iso);
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round(
    (startOfDay(new Date()) - startOfDay(date)) / 86_400_000,
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function RecentAnalyses({ entries }: { entries: Analysis[] }) {
  if (entries.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.recentHeader}>
        <Text style={home.sectionTitle} accessibilityRole="header">
          Recent analyses
        </Text>
        <Pressable
          onPress={() => router.navigate("/history")}
          accessibilityRole="link"
          hitSlop={8}
        >
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>
      {entries.map((entry) => {
        const score = entry.result.ats_score;
        const match = entry.result.job_match?.match_percentage;
        const meta =
          match !== undefined
            ? `${when(entry.createdAt)} · ${match}% job match`
            : when(entry.createdAt);
        const badge = badgeColors(score);
        return (
          <Pressable
            key={entry.id}
            onPress={() =>
              router.navigate({
                pathname: "/history",
                params: { open: entry.id },
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`${entry.fileName}, ATS score ${score}, ${meta}`}
            style={({ pressed }) => [styles.recentRow, pressed && home.pressed]}
          >
            <View
              style={[styles.badge, { backgroundColor: badge.backgroundColor }]}
            >
              <Text style={[styles.badgeText, { color: badge.color }]}>
                {score}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {entry.fileName}
              </Text>
              <Text style={home.muted} numberOfLines={1}>
                {meta}
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.placeholder}
              strokeWidth={2}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: space.xxs },
  section: { gap: space.xl },

  actions: { flexDirection: "row", gap: space.lg },
  action: { flex: 1, alignItems: "center", gap: space.md },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.xxl,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    color: colors.label,
  },

  tip: {
    backgroundColor: colors.tipBg,
    borderWidth: 1,
    borderColor: colors.tipBorder,
    borderRadius: radius.card,
    padding: space.card,
    gap: space.lg,
  },
  tipHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tipLabel: { flexDirection: "row", alignItems: "center", gap: space.md },
  tipLabelText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.sm,
    letterSpacing: 0.6,
    color: colors.amberText,
  },
  nextTip: {
    height: 32,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.tipBorder,
    justifyContent: "center",
  },
  nextTipText: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.amberText,
  },
  tipTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    lineHeight: 21,
    color: colors.text,
  },
  tipBody: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.tipBody,
  },

  jobCard: { flexDirection: "row", alignItems: "center", padding: 16 },
  jobIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  jobTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },

  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  seeAll: { fontFamily: fonts.body, fontSize: fontSize.md, color: colors.link },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
  },
  badge: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: fonts.heading, fontSize: fontSize.xl },
  rowTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.text,
  },
});
