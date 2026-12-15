// Skill Roadmap. No design file: built from the Analyze / Auto-Improve designs' parts.
// The roadmap opens on this same screen with a back button (Android back works too) and a
// share button. Every result is saved to History.
import { useFocusEffect, Stack } from "expo-router";
import {
  ArrowLeft,
  ChartNoAxesColumnIncreasing,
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
import LanguagePicker from "@/components/LanguagePicker";
import RoadmapResult, { shareRoadmap } from "@/components/RoadmapResult";
import { Text, TextInput } from "@/components/Typography";
import { postApi, resumeForm } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addHistory } from "@/lib/history";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { SkillRoadmap } from "@web/types";

export default function SkillRoadmapScreen() {
  const { file, jobDescription, language, setLanguage } = useResume();
  const { user } = useAuth();
  const [targetRole, setTargetRole] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SkillRoadmap | null>(null);
  const [showResults, setShowResults] = useState(false);

  // Leaving the screen goes back to the form; the roadmap stays one tap away.
  useFocusEffect(useCallback(() => () => setShowResults(false), []));

  // Android back on the roadmap goes to the form instead of leaving the screen.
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

  async function submit() {
    if (!file || loading) return;
    setLoading(true);
    setError(null);
    try {
      const form = resumeForm(file, jobDescription);
      if (targetRole.trim()) form.append("target_role", targetRole.trim());
      form.append("language", language);
      const roadmap = await postApi<SkillRoadmap>("/skill-roadmap", form);
      setResult(roadmap);
      setShowResults(true);
      void addHistory(user, {
        kind: "roadmap",
        fileName: file.name,
        result: roadmap,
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
      await shareRoadmap(result);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (showResults && result) {
    return (
      <>
        <Stack.Screen
          options={{
            title: "Your roadmap",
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
          <RoadmapResult data={result} />
          <HelpfulPrompt tool="roadmap" />
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: "Skill Roadmap",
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
            Find the skills you are missing for your target role and get a
            step-by-step plan with time estimates and free resources.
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
              placeholder="e.g. Backend Developer. Empty: AI suggests your next role"
              placeholderTextColor={colors.placeholder}
              value={targetRole}
              onChangeText={setTargetRole}
              editable={!loading}
              accessibilityLabel="Target role"
            />
          </Field>

          <Field>
            <FieldLabel note="(optional)">3. Job description</FieldLabel>
            <JobDescriptionField
              disabled={loading}
              placeholder="Paste the job post and the roadmap will target it"
            />
          </Field>

          <Field>
            <FieldLabel>4. Language</FieldLabel>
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
                <ChartNoAxesColumnIncreasing
                  size={20}
                  color={colors.onAccent}
                  strokeWidth={2}
                />
              )}
              <Text style={styles.mainButtonText}>
                {loading ? "Building your roadmap…" : "Build my roadmap"}
              </Text>
            </Pressable>
            <Text style={styles.caption}>
              {loading
                ? "Comparing your skills with the role. This can take up to a minute."
                : !file
                  ? "Choose your resume first."
                  : "Saved to History, so you can come back to it."}
            </Text>
            {result && !loading && (
              <Pressable
                onPress={() => setShowResults(true)}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={styles.link}>
                  See last roadmap ({result.target_role})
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
  formPage: { gap: space.section },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  intro: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },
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
