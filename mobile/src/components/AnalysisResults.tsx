// Analyzer results, after mobile/design/Results.html. Also used by History and Admin.
import {
  Check,
  CircleAlert,
  Lightbulb,
  type LucideIcon,
} from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import {
  colors,
  fonts,
  fontSize,
  lineHeight,
  radius,
  scoreColor,
  space,
} from "@/lib/theme";
import type { ResumeAnalysis } from "@web/types";

import ScoreRing from "./ScoreRing";

const SECTION_LABELS: Record<keyof ResumeAnalysis["section_scores"], string> = {
  skills: "Skills",
  experience: "Experience",
  education: "Education",
  formatting: "Formatting",
};

/** One-line verdict for the ATS score. The reason under it comes from the AI. */
export function scoreHeadline(score: number): string {
  if (score >= 85) return "Excellent, ready to send";
  if (score >= 70) return "Good, a few fixes away";
  if (score >= 50) return "Needs some work";
  return "Needs a lot of work";
}

/** Section bars in the design: 80+ green, 70+ blue, otherwise amber. */
function barColor(score: number): string {
  if (score >= 80) return colors.green;
  if (score >= 70) return colors.accent;
  return colors.amber;
}

export default function AnalysisResults({ data }: { data: ResumeAnalysis }) {
  return (
    <View style={styles.results}>
      <View style={[styles.card, styles.scoreCard]}>
        <ScoreRing
          score={data.ats_score}
          size={112}
          stroke={10}
          caption="/ 100"
          scoreSize={32}
          captionSize={11}
        />
        <View style={styles.scoreText}>
          <Text style={styles.kicker}>ATS score</Text>
          <Text style={styles.headline}>{scoreHeadline(data.ats_score)}</Text>
          {data.ats_reason ? (
            <Text style={styles.small}>{data.ats_reason}</Text>
          ) : null}
        </View>
      </View>

      {data.summary ? (
        <Card title="Summary">
          <Text style={styles.body}>{data.summary}</Text>
        </Card>
      ) : null}

      <Card title="Section scores">
        {(Object.keys(SECTION_LABELS) as (keyof typeof SECTION_LABELS)[]).map(
          (key) => {
            const value = Math.max(
              0,
              Math.min(100, Math.round(data.section_scores[key])),
            );
            return (
              <View
                style={styles.bar}
                key={key}
                accessible
                accessibilityLabel={`${SECTION_LABELS[key]}: ${value} out of 100`}
              >
                <View style={styles.barText}>
                  <Text style={styles.barLabel}>{SECTION_LABELS[key]}</Text>
                  <Text style={styles.barValue}>{value}</Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${value}%`, backgroundColor: barColor(value) },
                    ]}
                  />
                </View>
              </View>
            );
          },
        )}
      </Card>

      {data.job_match && (
        <Card
          title="Job match"
          right={
            <Text
              style={[
                styles.match,
                { color: scoreColor(data.job_match.match_percentage) },
              ]}
            >
              {data.job_match.match_percentage}%
            </Text>
          }
        >
          {data.job_match.missing_keywords.length > 0 ? (
            <>
              <Text style={styles.small}>
                Missing keywords from the job post
              </Text>
              <Chips items={data.job_match.missing_keywords} tone="missing" />
            </>
          ) : (
            <Text style={styles.small}>No important keywords missing.</Text>
          )}
        </Card>
      )}

      <ListCard
        title="Strengths"
        icon={Check}
        iconColor={colors.green}
        items={data.strengths}
      />
      <ListCard
        title="Weaknesses"
        icon={CircleAlert}
        iconColor={colors.red}
        items={data.weaknesses}
      />
      <ListCard
        title="Suggestions"
        icon={Lightbulb}
        iconColor={colors.accent}
        items={data.suggestions}
        numbered
      />

      {data.skills.length > 0 && (
        <View style={styles.skills}>
          <Text style={styles.cardTitle} accessibilityRole="header">
            Skills found
          </Text>
          <Chips items={data.skills} tone="skill" />
        </View>
      )}
    </View>
  );
}

function Card({
  title,
  right,
  children,
}: {
  title: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

function ListCard({
  title,
  icon: Icon,
  iconColor,
  items,
  numbered = false,
}: {
  title: string;
  icon: LucideIcon;
  iconColor: string;
  items: string[];
  numbered?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <View style={[styles.card, styles.listCard]}>
      <View style={styles.listTitle}>
        <Icon size={18} color={iconColor} strokeWidth={2.2} />
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {items.map((item, i) => (
        <Text key={`${i}-${item}`} style={styles.listItem}>
          {numbered ? `${i + 1}. ${item}` : item}
        </Text>
      ))}
    </View>
  );
}

function Chips({
  items,
  tone,
}: {
  items: string[];
  tone: "skill" | "missing";
}) {
  return (
    <View style={styles.chips}>
      {items.map((item, i) => (
        <Text
          key={`${i}-${item}`}
          style={[
            styles.chip,
            tone === "missing" ? styles.chipMissing : styles.chipSkill,
          ]}
        >
          {item}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  results: { gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: space.card,
    gap: space.xxl,
  },
  scoreCard: {
    borderRadius: radius.card,
    padding: space.screen,
    flexDirection: "row",
    alignItems: "center",
    gap: space.card,
  },
  scoreText: { flex: 1, gap: space.sm },
  kicker: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.sm,
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  headline: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xl,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.base,
    color: colors.label,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space.md,
  },
  cardTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },

  bar: { gap: space.sm },
  barText: { flexDirection: "row", justifyContent: "space-between" },
  barLabel: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },
  barValue: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    color: colors.text,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.track,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4 },

  match: { fontFamily: fonts.heading, fontSize: fontSize.h2 },

  listCard: { gap: space.lg },
  listTitle: { flexDirection: "row", alignItems: "center", gap: space.md },
  listItem: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.base,
    color: colors.label,
  },

  skills: { gap: space.lg },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  chip: {
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    overflow: "hidden",
  },
  chipSkill: { backgroundColor: colors.accentSoft, color: colors.accentText },
  chipMissing: { backgroundColor: colors.amberSoft, color: colors.amberText },
});
