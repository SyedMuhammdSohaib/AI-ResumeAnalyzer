// The top of Home: the score card for returning users, the welcome card and
// "How it works" for new ones.
import { router } from "expo-router";
import { Upload } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import ScoreRing from "@/components/ScoreRing";
import { Text } from "@/components/Typography";
import type { HistoryEntry } from "@/lib/history";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

import { home } from "./homeStyles";

type Analysis = Extract<HistoryEntry, { kind: "analysis" }>;

function deltaTag(score: number, previous: number | null) {
  if (previous === null) {
    return {
      text: "First scan",
      color: colors.accentText,
      backgroundColor: colors.accentSoft,
    };
  }
  const diff = score - previous;
  if (diff > 0) {
    return {
      text: `+${diff} since last scan`,
      color: colors.greenText,
      backgroundColor: colors.greenBadge,
    };
  }
  if (diff < 0) {
    return {
      text: `${diff} since last scan`,
      color: colors.logout,
      backgroundColor: colors.blockedBg,
    };
  }
  return {
    text: "Same as last scan",
    color: colors.accentText,
    backgroundColor: colors.accentSoft,
  };
}

function openFixesText(total: number, open: number): string {
  if (total === 0)
    return "Re-scan after you change your resume to track your progress.";
  if (open === 0) return "All fixes done. Re-scan to see your new score.";
  return `${open} ${open === 1 ? "fix" : "fixes"} from this scan ${open === 1 ? "is" : "are"} still open.`;
}

export function ScoreCard({
  latest,
  previousScore,
  checklistTotal,
  checklistOpen,
}: {
  latest: Analysis;
  previousScore: number | null;
  checklistTotal: number;
  checklistOpen: number;
}) {
  const score = latest.result.ats_score;
  const tag = deltaTag(score, previousScore);
  return (
    <View style={home.heroCard}>
      <View style={styles.scoreRow}>
        <ScoreRing
          score={score}
          size={96}
          stroke={9}
          caption="ATS score"
          scoreSize={28}
          captionSize={10}
        />
        <View style={styles.scoreText}>
          <Text
            style={[
              home.tag,
              { color: tag.color, backgroundColor: tag.backgroundColor },
            ]}
          >
            {tag.text}
          </Text>
          <Text style={styles.fileName} numberOfLines={1}>
            {latest.fileName}
          </Text>
          <Text style={home.muted} numberOfLines={3}>
            {openFixesText(checklistTotal, checklistOpen)}
          </Text>
        </View>
      </View>
      <View style={home.buttonRow}>
        <Pressable
          onPress={() => router.navigate("/auto-improve")}
          accessibilityRole="button"
          style={({ pressed }) => [home.mainButton, pressed && home.pressed]}
        >
          <Text style={home.mainButtonText}>Fix them now</Text>
        </Pressable>
        <Pressable
          onPress={() => router.navigate("/analyze")}
          accessibilityRole="button"
          style={({ pressed }) => [home.outlineButton, pressed && home.pressed]}
        >
          <Text style={home.outlineButtonText}>Re-scan</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Welcome card. With a resume already picked (but not scanned) it offers to analyze it. */
export function NewUserCard({
  fileName,
  error,
  picking,
  onChoose,
}: {
  fileName: string | null;
  error: string | null;
  /** True while the file picker is open: the buttons that open it are disabled. */
  picking: boolean;
  onChoose: () => void;
}) {
  return (
    <View style={[home.heroCard, styles.newCard]}>
      <Illustration />
      <View style={styles.newText}>
        <Text style={styles.newTitle} accessibilityRole="header">
          Get your ATS score in a minute
        </Text>
        <Text style={styles.newBody} numberOfLines={2}>
          {fileName
            ? `Current resume: ${fileName}`
            : "Upload a PDF or DOCX once. Every tool in the app uses it."}
        </Text>
      </View>
      {error && <Text style={home.error}>{error}</Text>}
      {fileName ? (
        <View style={home.buttonRow}>
          <Pressable
            onPress={() => router.navigate("/analyze")}
            accessibilityRole="button"
            style={({ pressed }) => [
              home.mainButton,
              styles.tall,
              pressed && home.pressed,
            ]}
          >
            <Text style={home.mainButtonText}>Analyze now</Text>
          </Pressable>
          <Pressable
            onPress={onChoose}
            disabled={picking}
            accessibilityRole="button"
            accessibilityLabel="Change resume"
            accessibilityState={{ disabled: picking, busy: picking }}
            style={({ pressed }) => [
              home.outlineButton,
              styles.tall,
              (pressed || picking) && home.pressed,
            ]}
          >
            <Text style={home.outlineButtonText}>Change</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={onChoose}
          disabled={picking}
          accessibilityRole="button"
          accessibilityState={{ disabled: picking, busy: picking }}
          style={({ pressed }) => [
            home.mainButton,
            styles.tall,
            (pressed || picking) && home.pressed,
          ]}
        >
          <Upload size={18} color={colors.onAccent} strokeWidth={2} />
          <Text style={home.mainButtonText}>
            {picking ? "Opening…" : "Upload resume"}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** Tilted resume, a "?" score ring and three chips. Decoration only. */
function Illustration() {
  return (
    <View
      style={styles.art}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.paper}>
        <View style={[styles.line, styles.lineHead]} />
        <View style={styles.line} />
        <View style={[styles.line, { width: "80%" }]} />
        <View style={styles.line} />
        <View style={[styles.line, { width: "60%" }]} />
      </View>
      <View style={styles.question}>
        <Text style={styles.questionText}>?</Text>
      </View>
      <View style={styles.chips}>
        <Text
          style={[
            styles.chip,
            { backgroundColor: colors.greenBadge, color: colors.greenText },
          ]}
        >
          ATS score
        </Text>
        <Text
          style={[
            styles.chip,
            { backgroundColor: colors.amberSoft, color: colors.amberText },
          ]}
        >
          Job match %
        </Text>
        <Text
          style={[
            styles.chip,
            { backgroundColor: colors.accentSoft, color: colors.accentText },
          ]}
        >
          Better bullets
        </Text>
      </View>
    </View>
  );
}

const STEPS = [
  "Upload your resume (PDF or DOCX).",
  "Get your ATS score, strengths and weak spots.",
  "Fix lines with AI and download a new CV.",
];

export function HowItWorks() {
  return (
    <View style={home.card}>
      <Text style={home.sectionTitle} accessibilityRole="header">
        How it works
      </Text>
      {STEPS.map((step, i) => (
        <View key={step} style={styles.step}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>{i + 1}</Text>
          </View>
          <Text style={styles.stepText}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  scoreText: { flex: 1, gap: space.sm },
  fileName: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },

  newCard: { padding: space.screen },
  newText: { gap: space.sm },
  newTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  newBody: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },
  tall: { height: 50 },

  art: { height: 118 },
  paper: {
    position: "absolute",
    left: 16,
    top: 6,
    width: 92,
    height: 108,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    transform: [{ rotate: "-6deg" }],
    paddingVertical: 14,
    paddingHorizontal: 12,
    gap: space.md,
  },
  line: { height: 5, borderRadius: 3, backgroundColor: colors.dashed },
  lineHead: { height: 6, width: 48, backgroundColor: colors.accent },
  question: {
    position: "absolute",
    left: 96,
    top: 30,
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 6,
    borderColor: colors.accent,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  questionText: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: colors.white,
  },
  chips: {
    position: "absolute",
    right: 4,
    top: 14,
    gap: space.md,
    alignItems: "flex-end",
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },

  step: { flexDirection: "row", alignItems: "flex-start", gap: space.xl },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: {
    fontFamily: fonts.heading,
    fontSize: fontSize.md,
    color: colors.link,
  },
  stepText: {
    flex: 1,
    paddingTop: 4,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.label,
  },
});
