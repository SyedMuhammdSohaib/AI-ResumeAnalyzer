// Skill roadmap: summary, skills you have, and a timeline of skills to learn. Used by the
// Skill Roadmap screen and by History. Built from the design's tokens (no design file).
import { Clock, ExternalLink } from "lucide-react-native";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import { MIME_TYPES, shareFile } from "@/lib/files";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { SkillGap, SkillRoadmap } from "@web/types";

const PRIORITY_COLORS: Record<
  SkillGap["priority"],
  { color: string; backgroundColor: string }
> = {
  High: { color: colors.logout, backgroundColor: colors.blockedBg },
  Medium: { color: colors.amberText, backgroundColor: colors.amberSoft },
  Low: { color: colors.greenText, backgroundColor: colors.greenBadge },
};

function searchUrl(resource: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(resource)}`;
}

export function roadmapText(data: SkillRoadmap): string {
  const gaps = data.gaps.map(
    (g, i) =>
      `${i + 1}. ${g.skill} (${g.priority} priority, ${g.time_estimate})\n` +
      `   Why: ${g.why}\n` +
      g.steps.map((s, j) => `   ${j + 1}) ${s}`).join("\n") +
      (g.resources.length ? `\n   Resources: ${g.resources.join("; ")}` : ""),
  );
  return (
    `Roadmap to ${data.target_role}\n${data.summary}\nEstimated time: ${data.total_time}\n\n` +
    `Skills I have: ${data.current_skills.join(", ")}\n\n${gaps.join("\n\n")}\n`
  );
}

export async function shareRoadmap(data: SkillRoadmap): Promise<void> {
  await shareFile("skill-roadmap.txt", roadmapText(data), MIME_TYPES.txt);
}

export default function RoadmapResult({ data }: { data: SkillRoadmap }) {
  return (
    <View style={styles.results}>
      <View style={styles.card}>
        <Text style={styles.kicker}>Your roadmap to</Text>
        <Text style={styles.role}>{data.target_role}</Text>
        {data.summary ? <Text style={styles.body}>{data.summary}</Text> : null}
        <View style={styles.stats}>
          <Stat value={data.total_time} label="part-time" />
          <Stat
            value={String(data.gaps.length)}
            label={
              data.gaps.length === 1 ? "skill to learn" : "skills to learn"
            }
          />
        </View>
      </View>

      {data.current_skills.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Skills you already have
          </Text>
          <View style={styles.chips}>
            {data.current_skills.map((skill, i) => (
              <Text key={`${i}-${skill}`} style={styles.chip}>
                {skill}
              </Text>
            ))}
          </View>
        </View>
      )}

      {data.gaps.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            What to learn, in order
          </Text>
          {data.gaps.map((gap, i) => (
            <GapStep
              key={`${i}-${gap.skill}`}
              gap={gap}
              number={i + 1}
              last={i === data.gaps.length - 1}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={2}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function GapStep({
  gap,
  number,
  last,
}: {
  gap: SkillGap;
  number: number;
  last: boolean;
}) {
  const priority = PRIORITY_COLORS[gap.priority] ?? PRIORITY_COLORS.Medium;
  return (
    <View style={styles.step}>
      {/* Timeline: a numbered dot, and a line down to the next step. */}
      <View style={styles.rail}>
        <View style={styles.dot}>
          <Text style={styles.dotText}>{number}</Text>
        </View>
        {!last && <View style={styles.line} />}
      </View>

      <View style={[styles.card, styles.gapCard]}>
        <Text style={styles.skill}>{gap.skill}</Text>
        <View style={styles.meta}>
          <Text style={[styles.tag, priority]}>{gap.priority} priority</Text>
          <View style={styles.time}>
            <Clock size={14} color={colors.muted} strokeWidth={1.9} />
            <Text style={styles.small}>{gap.time_estimate}</Text>
          </View>
        </View>
        {gap.why ? <Text style={styles.small}>{gap.why}</Text> : null}

        {gap.steps.length > 0 && (
          <View style={styles.steps}>
            {gap.steps.map((step, j) => (
              <View style={styles.stepRow} key={`${j}-${step}`}>
                <Text style={styles.stepIndex}>{j + 1}.</Text>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        )}

        {gap.resources.length > 0 && (
          <View style={styles.resources}>
            <Text style={styles.resourcesTitle}>FREE RESOURCES</Text>
            {gap.resources.map((resource, j) => (
              <Pressable
                key={`${j}-${resource}`}
                accessibilityRole="link"
                accessibilityHint="Searches for this resource in the browser"
                onPress={() => void Linking.openURL(searchUrl(resource))}
                style={({ pressed }) => [
                  styles.resource,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.resourceText}>{resource}</Text>
                <ExternalLink size={14} color={colors.link} strokeWidth={1.9} />
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  results: { gap: space.section },
  pressed: { opacity: 0.7 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.lg,
  },
  kicker: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.sm,
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  role: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  body: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.label,
  },
  small: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },

  stats: { flexDirection: "row", gap: space.lg, marginTop: space.xs },
  stat: {
    flex: 1,
    backgroundColor: colors.surfaceSunken,
    borderRadius: radius.md,
    padding: space.xl,
    gap: space.xxs,
  },
  statValue: {
    fontFamily: fonts.heading,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    color: colors.muted,
  },

  section: { gap: space.xl },
  sectionTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  chip: {
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    color: colors.accentText,
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    overflow: "hidden",
  },

  step: { flexDirection: "row", gap: space.xl },
  rail: { width: 28, alignItems: "center" },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  dotText: {
    fontFamily: fonts.heading,
    fontSize: fontSize.md,
    color: colors.onAccent,
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: colors.borderStrong,
    marginVertical: space.xs,
  },
  gapCard: { flex: 1, marginBottom: space.xl },
  skill: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xl,
    color: colors.text,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.lg,
  },
  tag: {
    paddingVertical: 3,
    paddingHorizontal: space.md,
    borderRadius: 8,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
  time: { flexDirection: "row", alignItems: "center", gap: space.xs },
  steps: { gap: space.sm },
  stepRow: { flexDirection: "row", gap: space.md },
  stepIndex: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.link,
    minWidth: 18,
  },
  stepText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.label,
  },
  resources: {
    gap: space.xs,
    borderTopWidth: 1,
    borderTopColor: colors.navBorder,
    paddingTop: space.lg,
  },
  resourcesTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 0.8,
    color: colors.menuLabel,
  },
  resource: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 36,
  },
  resourceText: {
    flexShrink: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.link,
  },
});
