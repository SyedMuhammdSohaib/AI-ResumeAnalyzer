// Interview Questions. No design file: built from the Analyze / Auto-Improve designs' parts.
// The questions open on this same screen with a back button (Android back works too) and
// a share button. Every result is saved to History.
import { useFocusEffect, Stack } from "expo-router";
import {
  ArrowLeft,
  MessageCircle,
  Minus,
  Plus,
  Share2,
} from "lucide-react-native";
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
import InterviewResult, { shareInterview } from "@/components/InterviewResult";
import LanguagePicker from "@/components/LanguagePicker";
import { Text, TextInput } from "@/components/Typography";
import { postApi, resumeForm } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addHistory } from "@/lib/history";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { InterviewPrep } from "@web/types";

// Must match MAX_INTERVIEW_QUESTIONS in the backend.
const MAX_QUESTIONS = 30;
const DEFAULT_QUESTIONS = 10;
const PRESETS = [5, 10, 20];

export default function InterviewQuestionsScreen() {
  const { file, jobDescription, language, setLanguage } = useResume();
  const { user } = useAuth();
  const [targetRole, setTargetRole] = useState("");
  const [count, setCount] = useState(DEFAULT_QUESTIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InterviewPrep | null>(null);
  const [showResults, setShowResults] = useState(false);

  // Leaving the screen goes back to the form; the questions stay one tap away.
  useFocusEffect(useCallback(() => () => setShowResults(false), []));

  // Android back on the questions goes to the form instead of leaving the screen.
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

  const changeCount = (by: number) =>
    setCount((c) => Math.max(1, Math.min(MAX_QUESTIONS, c + by)));

  async function submit() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      const form = resumeForm(file, jobDescription);
      if (targetRole.trim()) form.append("target_role", targetRole.trim());
      form.append("language", language);
      form.append("count", String(count));
      const prep = await postApi<InterviewPrep>("/interview-questions", form);
      setResult(prep);
      setShowResults(true);
      void addHistory(user, {
        kind: "interview",
        fileName: file.name,
        result: prep,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function share() {
    if (!result) return;
    setError(null);
    try {
      await shareInterview(result);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (showResults && result) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Your questions",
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
                onPress={() => void share()}
              >
                <Share2 size={20} color={colors.text} strokeWidth={1.8} />
              </HeaderButton>
            ),
          }}
        />
        <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
          {error && <Text style={styles.error}>{error}</Text>}
          <InterviewResult data={result} showShare={false} />
          <HelpfulPrompt tool="interview" />
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Interview Questions",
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
          <Text style={styles.intro}>
            Likely questions for your target role, each with why it is asked, a
            sample answer built from your resume and a tip.
          </Text>

          <Field>
            <FieldLabel>1. Your resume</FieldLabel>
            <ResumePicker disabled={loading} />
          </Field>

          <Field>
            <FieldLabel note="(optional)">2. Target role</FieldLabel>
            <TextInput
              style={styles.input}
              maxLength={200}
              placeholder="e.g. Frontend Developer. Empty: AI picks it from your resume"
              placeholderTextColor={colors.placeholder}
              value={targetRole}
              onChangeText={setTargetRole}
              editable={!loading}
              accessibilityLabel="Target role"
            />
          </Field>

          <Field>
            <FieldLabel>3. Number of questions</FieldLabel>
            <View style={styles.countRow}>
              <View style={styles.stepper}>
                <StepButton
                  label="Fewer questions"
                  disabled={loading || count <= 1}
                  onPress={() => changeCount(-1)}
                >
                  <Minus size={18} color={colors.text} strokeWidth={2} />
                </StepButton>
                <Text
                  style={styles.countValue}
                  accessibilityLabel={`${count} questions`}
                  accessibilityLiveRegion="polite"
                >
                  {count}
                </Text>
                <StepButton
                  label="More questions"
                  disabled={loading || count >= MAX_QUESTIONS}
                  onPress={() => changeCount(1)}
                >
                  <Plus size={18} color={colors.text} strokeWidth={2} />
                </StepButton>
              </View>
              {PRESETS.map((n) => {
                const active = n === count;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setCount(n)}
                    disabled={loading}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${n} questions`}
                    style={[styles.preset, active && styles.presetActive]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        active && styles.presetTextActive,
                      ]}
                    >
                      {n}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>
              1 to {MAX_QUESTIONS}. More questions take a little longer.
            </Text>
          </Field>

          <Field>
            <FieldLabel note="(optional)">4. Job description</FieldLabel>
            <JobDescriptionField
              disabled={loading}
              placeholder="Paste the job post and the questions will target it"
            />
          </Field>

          <Field>
            <FieldLabel>5. Language</FieldLabel>
            <LanguagePicker
              value={language}
              onChange={setLanguage}
              disabled={loading}
            />
          </Field>

          <View style={styles.submit}>
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              onPress={submit}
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
                <MessageCircle
                  size={20}
                  color={colors.onAccent}
                  strokeWidth={2}
                />
              )}
              <Text style={styles.mainButtonText}>
                {loading
                  ? "Writing your questions…"
                  : `Get ${count} ${count === 1 ? "question" : "questions"}`}
              </Text>
            </Pressable>
            <Text style={styles.caption}>
              {loading
                ? "Reading your resume and preparing questions. This can take up to a minute."
                : !file
                  ? "Choose your resume first."
                  : "Saved to History, so you can practice later."}
            </Text>
            {result && !loading && (
              <Pressable
                onPress={() => setShowResults(true)}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>
                  See last questions ({result.questions.length})
                </Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

function StepButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.step,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {children}
    </Pressable>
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
  disabled: { opacity: 0.4 },
  intro: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },
  hint: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },

  input: {
    height: 50,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: space.xxl,
    fontFamily: fonts.body,
    fontSize: fontSize.base,
  },

  countRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    flexWrap: "wrap",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  step: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  countValue: {
    minWidth: 36,
    textAlign: "center",
    fontFamily: fonts.heading,
    fontSize: fontSize.h3,
    color: colors.text,
  },
  preset: {
    height: 40,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  presetActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  presetText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },
  presetTextActive: { fontFamily: fonts.bodySemibold, color: colors.white },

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
