// Auto-Improve, after mobile/design/AutoImprove.html. The form finds weak lines; the
// rewrites open on this same screen with a back button (Android back works too) and a
// share button. "Get the improved CV" builds a .docx or PDF and opens the share menu.
import { useFocusEffect, Stack } from "expo-router";
import { ArrowLeft, Check, Share2, Sparkles } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { HeaderButton } from "@/components/AppHeader";
import HelpfulPrompt from "@/components/HelpfulPrompt";
import {
  Field,
  FieldLabel,
  JobDescriptionField,
  ResumePicker,
} from "@/components/form/FormParts";
import {
  CvCard,
  LineCard,
  useCopy,
  type CvFormat,
} from "@/components/improve/ImproveParts";
import { Text } from "@/components/Typography";
import { postApi, postApiBytes, resumeForm } from "@/lib/api";
import { MIME_TYPES, shareFile } from "@/lib/files";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { ImprovedCvText, ImprovedLine, ImproveResult } from "@web/types";

function toText(lines: ImprovedLine[]): string {
  return lines
    .map(
      (line, i) =>
        `${i + 1}. BEFORE: ${line.original}\n   AFTER:  ${line.improved}`,
    )
    .join("\n\n");
}

export default function AutoImproveScreen() {
  const { file, jobDescription } = useResume();
  const [loading, setLoading] = useState(false);
  const [building, setBuilding] = useState<CvFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<ImprovedLine[]>([]);
  const [showResults, setShowResults] = useState(false);
  // The AI-written CV, reused for both formats while its inputs stay the same.
  const [cv, setCv] = useState<{ key: string; markdown: string } | null>(null);
  const [copiedAll, copyAll] = useCopy();

  const busy = loading || building !== null;

  // Leaving the screen goes back to the form; the rewrites stay one tap away.
  useFocusEffect(useCallback(() => () => setShowResults(false), []));

  // Android back on the results goes to the form instead of leaving the screen.
  useFocusEffect(
    useCallback(() => {
      if (!showResults) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setShowResults(false);
        return true;
      });
      return () => sub.remove();
    }, [showResults]),
  );

  async function improve() {
    if (!file || busy) return;
    setLoading(true);
    setError(null);
    try {
      const result = await postApi<ImproveResult>(
        "/improve",
        resumeForm(file, jobDescription),
      );
      setLines(result.lines);
      setShowResults(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function improvedMarkdown(): Promise<string> {
    if (!file) throw new Error("Choose your resume first.");
    const key = JSON.stringify([
      file.uri,
      file.name,
      file.size,
      jobDescription.trim(),
      lines,
    ]);
    if (cv?.key === key) return cv.markdown;
    const form = resumeForm(file, jobDescription);
    // Reuse the rewrites already shown so the new CV matches them.
    if (lines.length) form.append("rewrites", JSON.stringify(lines));
    const { markdown } = await postApi<ImprovedCvText>(
      "/improved-cv/markdown",
      form,
    );
    setCv({ key, markdown });
    return markdown;
  }

  async function downloadCv(format: CvFormat) {
    if (!file || busy) return;
    setBuilding(format);
    setError(null);
    try {
      // The AI writes the CV once; each format is then rendered without another AI call.
      const markdown = await improvedMarkdown();
      const bytes = await postApiBytes("/render-cv", { markdown, format });
      await shareFile(`improved-resume.${format}`, bytes, MIME_TYPES[format]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBuilding(null);
    }
  }

  async function shareText() {
    setError(null);
    try {
      await shareFile("resume-improvements.txt", toText(lines), MIME_TYPES.txt);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const errorText = error ? <Text style={styles.error}>{error}</Text> : null;

  if (showResults && lines.length > 0) {
    return (
      <>
        <Stack.Screen
          options={{
            headerLeft: () => (
              <HeaderButton
                label="Back to the form"
                onPress={() => setShowResults(false)}
              >
                <ArrowLeft size={22} color={colors.text} strokeWidth={1.9} />
              </HeaderButton>
            ),
            headerRight: () => (
              <HeaderButton
                label="Share as a text file"
                onPress={() => void shareText()}
              >
                <Share2 size={20} color={colors.text} strokeWidth={1.8} />
              </HeaderButton>
            ),
          }}
        />
        <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
          <View style={styles.summary}>
            <Text style={styles.summaryText}>
              {lines.length} weak {lines.length === 1 ? "line" : "lines"} found
            </Text>
            <Pressable
              onPress={() => void copyAll(toText(lines))}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.smallButton,
                pressed && styles.pressed,
              ]}
            >
              {copiedAll && (
                <Check size={14} color={colors.green} strokeWidth={2.4} />
              )}
              <Text style={styles.smallButtonText}>
                {copiedAll ? "Copied" : "Copy all"}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.note}>
            Replace placeholders like [X]% with your real numbers before you use
            a line.
          </Text>

          {lines.map((line, i) => (
            <LineCard key={`${i}-${line.original}`} line={line} />
          ))}

          <HelpfulPrompt key={lines.map((l) => l.original).join("\n")} tool="auto_improve" />

          {errorText}
          <CvCard
            building={building}
            disabled={!file}
            onDownload={downloadCv}
          />
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{ headerLeft: undefined, headerRight: undefined }}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.page, styles.formPage]}
          keyboardShouldPersistTaps="handled"
        >
          <Field>
            <FieldLabel>1. Your resume</FieldLabel>
            <ResumePicker disabled={busy} />
          </Field>

          <Field>
            <FieldLabel note="(optional)">2. Job description</FieldLabel>
            <JobDescriptionField
              disabled={busy}
              placeholder="Paste the job post to tailor the rewrites to it"
            />
          </Field>

          <View style={styles.findCard}>
            <Text style={styles.findTitle} accessibilityRole="header">
              Find & fix weak lines
            </Text>
            <Text style={styles.note}>
              AI finds the weakest lines in your resume and writes a stronger
              version of each, with the reason.
            </Text>
            <Pressable
              onPress={improve}
              disabled={!file || busy}
              accessibilityRole="button"
              accessibilityState={{ disabled: !file || busy, busy: loading }}
              style={({ pressed }) => [
                styles.mainButton,
                (!file || busy) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Sparkles size={20} color={colors.onAccent} strokeWidth={2} />
              )}
              <Text style={styles.mainButtonText}>
                {loading
                  ? "Finding weak lines…"
                  : lines.length
                    ? "Run again"
                    : "Find weak lines"}
              </Text>
            </Pressable>
            {!file && (
              <Text style={styles.caption}>Choose your resume first.</Text>
            )}
            {lines.length > 0 && !loading && (
              <Pressable
                onPress={() => setShowResults(true)}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>
                  See last rewrites ({lines.length})
                </Text>
              </Pressable>
            )}
          </View>

          {errorText}
          <CvCard
            building={building}
            disabled={!file || loading}
            onDownload={downloadCv}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingTop: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: 16,
  },
  formPage: { gap: space.section },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },

  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
  },
  summaryText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },
  smallButton: {
    height: 36,
    paddingHorizontal: space.xl,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  smallButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  note: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },

  findCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: space.card,
    gap: space.xl,
  },
  findTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  mainButton: {
    height: 54,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  mainButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xl,
    color: colors.onAccent,
  },
  caption: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: "center",
  },
  link: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.link,
    textAlign: "center",
  },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },
});
