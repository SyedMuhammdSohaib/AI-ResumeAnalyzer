// Cover Letter. No design file: built from the Analyze / Auto-Improve designs' parts.
// The form needs the resume and a job description; the letter opens on this same screen
// with a back button (Android back works too) and a share button, and can be edited.
import { useFocusEffect, Stack } from "expo-router";
import {
  ArrowLeft,
  Check,
  Copy,
  Mail,
  RotateCw,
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
import { useCopy } from "@/components/improve/ImproveParts";
import { Text, TextInput } from "@/components/Typography";
import { postApi, resumeForm } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { MIME_TYPES, shareFile } from "@/lib/files";
import { addHistory, jobFromDescription } from "@/lib/history";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { CoverLetterResult } from "@web/types";

// Must match the backend: /cover-letter needs a job description of at least 20 characters.
const MIN_JD_LENGTH = 20;

function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export default function CoverLetterScreen() {
  const { file, jobDescription } = useResume();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [letter, setLetter] = useState("");
  // Counts the letters written, so "Was this helpful?" asks again after "Write again".
  const [letterId, setLetterId] = useState(0);
  const [showLetter, setShowLetter] = useState(false);
  const [copied, copy] = useCopy();

  const jd = jobDescription.trim();
  const ready = file !== null && jd.length >= MIN_JD_LENGTH;

  // Leaving the screen goes back to the form; the letter stays one tap away.
  useFocusEffect(useCallback(() => () => setShowLetter(false), []));

  // Android back on the letter goes to the form instead of leaving the screen.
  useFocusEffect(
    useCallback(() => {
      if (!showLetter) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setShowLetter(false);
        return true;
      });
      return () => sub.remove();
    }, [showLetter]),
  );

  async function generate() {
    if (!file || !ready || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await postApi<CoverLetterResult>(
        "/cover-letter",
        resumeForm(file, jd),
      );
      setLetter(result.cover_letter);
      setLetterId((n) => n + 1);
      setShowLetter(true);
      void addHistory(user, {
        kind: "cover_letter",
        fileName: file.name,
        result: { cover_letter: result.cover_letter, job: jobFromDescription(jd) },
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function shareText() {
    setError(null);
    try {
      await shareFile("cover-letter.txt", letter, MIME_TYPES.txt);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const errorText = error ? <Text style={styles.error}>{error}</Text> : null;

  if (showLetter && letter) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Your cover letter",
            headerLeft: () => (
              <HeaderButton
                label="Back to the form"
                onPress={() => setShowLetter(false)}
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
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.page}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.summary}>
              <Text style={styles.summaryText}>
                {wordCount(letter)} words · for {file?.name ?? "your resume"}
              </Text>
            </View>
            <Text style={styles.note}>
              Uses only facts from your resume. Tap the text to edit it before
              you copy or share it.
            </Text>

            <TextInput
              style={styles.letter}
              multiline
              value={letter}
              onChangeText={setLetter}
              textAlignVertical="top"
              accessibilityLabel="Your cover letter"
            />

            {errorText}
            <View style={styles.actions}>
              <Pressable
                onPress={() => void copy(letter)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.mainButton,
                  styles.grow,
                  pressed && styles.pressed,
                ]}
              >
                {copied ? (
                  <Check size={20} color={colors.onAccent} strokeWidth={2.4} />
                ) : (
                  <Copy size={20} color={colors.onAccent} strokeWidth={2} />
                )}
                <Text style={styles.mainButtonText}>
                  {copied ? "Copied" : "Copy letter"}
                </Text>
              </Pressable>
              <Pressable
                onPress={generate}
                disabled={!ready || loading}
                accessibilityRole="button"
                accessibilityLabel="Write a new version"
                accessibilityState={{
                  disabled: !ready || loading,
                  busy: loading,
                }}
                style={({ pressed }) => [
                  styles.outlineButton,
                  (!ready || loading) && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {loading ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <RotateCw
                    size={18}
                    color={colors.accentText}
                    strokeWidth={1.9}
                  />
                )}
                <Text style={styles.outlineButtonText}>
                  {loading ? "Writing…" : "Write again"}
                </Text>
              </Pressable>
            </View>
            {/* Asks again for each new letter, not after every edit to it. */}
            <HelpfulPrompt key={letterId} tool="cover_letter" />
          </ScrollView>
        </KeyboardAvoidingView>
      </>
    );
  }

  const jdShort = jd.length < MIN_JD_LENGTH;

  return (
    <>
      <Stack.Screen
        options={{
          title: "Cover Letter",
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
            Writes a cover letter tailored to the job, using only facts from
            your resume.
          </Text>

          <Field>
            <FieldLabel>1. Your resume</FieldLabel>
            <ResumePicker disabled={loading} />
          </Field>

          <Field>
            <FieldLabel note="(required)">2. Job description</FieldLabel>
            <JobDescriptionField
              disabled={loading}
              placeholder="Paste the job post. The letter is written for this job."
            />
            <Text
              style={[styles.hint, jdShort && jd.length > 0 && styles.hintWarn]}
            >
              {jdShort
                ? `At least ${MIN_JD_LENGTH} characters (${jd.length} so far).`
                : `${wordCount(jd)} words`}
            </Text>
          </Field>

          <View style={styles.submit}>
            {errorText}
            <Pressable
              onPress={generate}
              disabled={!ready || loading}
              accessibilityRole="button"
              accessibilityState={{
                disabled: !ready || loading,
                busy: loading,
              }}
              style={({ pressed }) => [
                styles.mainButton,
                (!ready || loading) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {loading ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Mail size={20} color={colors.onAccent} strokeWidth={2} />
              )}
              <Text style={styles.mainButtonText}>
                {loading ? "Writing…" : "Write cover letter"}
              </Text>
            </Pressable>
            <Text style={styles.caption}>
              {loading
                ? "Writing your cover letter. This can take up to a minute."
                : !file
                  ? "Choose your resume first."
                  : jdShort
                    ? "Paste the job description to continue."
                    : "Takes up to a minute. Your file is not stored."}
            </Text>
            {letter !== "" && !loading && (
              <Pressable
                onPress={() => setShowLetter(true)}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>See last letter</Text>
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
  formPage: { gap: space.section },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  intro: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },
  hint: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  hintWarn: { color: colors.amberText },
  note: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },

  summary: {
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
  letter: {
    minHeight: 360,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    padding: 16,
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 22,
  },

  submit: { gap: space.lg },
  actions: { flexDirection: "row", gap: space.lg },
  grow: { flex: 1 },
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
  outlineButton: {
    height: 54,
    paddingHorizontal: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  outlineButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.accentText,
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
