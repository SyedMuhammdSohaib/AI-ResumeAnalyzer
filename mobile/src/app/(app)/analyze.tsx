// Resume Analyzer, after mobile/design/Analyze.html (form) and Results.html (results).
// Results open on this same screen: the header then shows "Your results" with a back
// button (Android's back button works too) and a share button.
import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect, Stack } from "expo-router";
import { ArrowLeft, Share2, Sparkle } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";

import AnalysisResults, { scoreHeadline } from "@/components/AnalysisResults";
import { HeaderButton } from "@/components/AppHeader";
import HelpfulPrompt from "@/components/HelpfulPrompt";
import {
  Field,
  FieldLabel,
  JobDescriptionField,
  ResumePicker,
} from "@/components/form/FormParts";
import LanguagePicker from "@/components/LanguagePicker";
import { Text } from "@/components/Typography";
import { postApi, resumeForm } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addHistory } from "@/lib/history";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { ResumeAnalysis } from "@web/types";

/** Plain-text summary for the share sheet. */
function shareText(fileName: string, data: ResumeAnalysis): string {
  const s = data.section_scores;
  const lines = [
    `Resume check for ${fileName}`,
    `ATS score: ${data.ats_score}/100 (${scoreHeadline(data.ats_score)})`,
    `Skills ${s.skills} · Experience ${s.experience} · Education ${s.education} · Formatting ${s.formatting}`,
  ];
  if (data.job_match)
    lines.push(`Job match: ${data.job_match.match_percentage}%`);
  if (data.suggestions.length > 0) {
    lines.push(
      "",
      "Suggestions:",
      ...data.suggestions.map((t, i) => `${i + 1}. ${t}`),
    );
  }
  return lines.join("\n");
}

async function share(text: string) {
  try {
    await Share.share({ message: text });
  } catch {
    // Browsers without a share sheet: copy instead.
    await Clipboard.setStringAsync(text);
    if (Platform.OS === "web") window.alert("Results copied to the clipboard.");
    else Alert.alert("Copied", "Results copied to the clipboard.");
  }
}

export default function AnalyzerScreen() {
  const { file, jobDescription, language, setLanguage } = useResume();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    fileName: string;
    data: ResumeAnalysis;
  } | null>(null);
  const [showResults, setShowResults] = useState(false);

  // Leaving the screen goes back to the form, so "Re-scan" from Home lands on it.
  // The results stay one tap away ("See last results") and in History.
  useFocusEffect(
    useCallback(() => {
      return () => setShowResults(false);
    }, []),
  );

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

  async function analyze() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      const form = resumeForm(file, jobDescription);
      form.append("language", language);
      const analysis = await postApi<ResumeAnalysis>("/analyze", form);
      setResult({ fileName: file.name, data: analysis });
      setShowResults(true);
      void addHistory(user, {
        kind: "analysis",
        fileName: file.name,
        result: analysis,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (showResults && result) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Your results",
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
                label="Share results"
                onPress={() =>
                  void share(shareText(result.fileName, result.data))
                }
              >
                <Share2 size={20} color={colors.text} strokeWidth={1.8} />
              </HeaderButton>
            ),
          }}
        />
        <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
          <AnalysisResults data={result.data} />
          <HelpfulPrompt tool="analysis" />
          <Pressable
            onPress={() => router.navigate("/auto-improve")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.mainButton,
              styles.fixButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.mainButtonText}>Fix it with Auto-Improve</Text>
          </Pressable>
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Resume Analyzer",
          headerLeft: undefined,
          headerRight: undefined,
        }}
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
            <ResumePicker disabled={loading} />
          </Field>

          <Field>
            <FieldLabel note="(optional)">2. Job description</FieldLabel>
            <JobDescriptionField disabled={loading} />
          </Field>

          <Field>
            <FieldLabel>3. Feedback language</FieldLabel>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              disabled={loading}
            />
          </Field>

          <View style={styles.spacer} />

          <View style={styles.submit}>
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              onPress={analyze}
              disabled={!file || loading}
              accessibilityRole="button"
              accessibilityState={{ disabled: !file || loading, busy: loading }}
              style={({ pressed }) => [
                styles.mainButton,
                (!file || loading) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Sparkle size={20} color={colors.onAccent} strokeWidth={2} />
              )}
              <Text style={styles.mainButtonText}>
                {loading ? "Analyzing…" : "Analyze resume"}
              </Text>
            </Pressable>
            <Text style={styles.caption}>
              {loading
                ? "Reading your resume and asking the AI. This can take up to a minute."
                : !file
                  ? "Choose your resume first."
                  : "Takes up to a minute. Your file is not stored."}
            </Text>
            {result && !loading && (
              <Pressable
                onPress={() => setShowResults(true)}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>
                  See last results ({result.data.ats_score}/100)
                </Text>
              </Pressable>
            )}
          </View>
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
  formPage: { flexGrow: 1, gap: space.section },
  spacer: { flexGrow: 1 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },

  submit: { gap: space.lg },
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
  fixButton: { marginTop: space.xs },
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
