// Login screen, after mobile/design/design/Login.html.
import { router } from "expo-router";
import { FileCheck } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Text as SvgText } from "react-native-svg";

import {
  AuthField,
  ErrorMessage,
  GoogleButton,
  OrDivider,
  PrimaryButton,
  TextLink,
  authStyles,
} from "@/components/AuthParts";
import { Text } from "@/components/Typography";
import { useAuth } from "@/lib/auth";
import { signInWithGoogle } from "@/lib/googleAuth";
import { authErrorMessage, supabase } from "@/lib/supabase";
import { colors, fonts, fontSize, lineHeight, radius, space } from "@/lib/theme";

const NOT_SET_UP =
  "Accounts are not set up yet: add the Supabase keys to mobile/.env and restart Expo. " +
  "Every tool still works without an account.";

export default function LoginScreen() {
  const { enabled, continueAsGuest } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // On success the session changes and the root layout opens Home by itself.
  async function logIn() {
    if (!supabase) {
      setError(NOT_SET_UP);
      return;
    }
    if (busy) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy("email");
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(null);
    if (error) setError(authErrorMessage(error));
  }

  async function google() {
    if (!supabase) {
      setError(NOT_SET_UP);
      return;
    }
    if (busy) return;
    setBusy("google");
    setError(null);
    setError(await signInWithGoogle());
    setBusy(null);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <Hero />

          <View style={styles.intro}>
            <Text style={authStyles.headline} accessibilityRole="header">
              Get the job-ready{"\n"}resume, faster.
            </Text>
            <Text style={authStyles.subtitle}>
              Log in to analyze, improve and save your resumes.
            </Text>
          </View>

          <GoogleButton label="Continue with Google" onPress={google} busy={busy === "google"} />
          <OrDivider />

          <View style={styles.form}>
            <AuthField
              label="Email"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              editable={!busy}
              returnKeyType="next"
            />
            <AuthField
              label="Password"
              placeholder="Your password"
              password
              action={
                <TextLink
                  label="Forgot password?"
                  onPress={() => router.push("/forgot-password")}
                />
              }
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              editable={!busy}
              onSubmitEditing={logIn}
              returnKeyType="go"
            />
            <ErrorMessage text={error} />
          </View>

          <View style={styles.spacer} />

          {enabled ? (
            <PrimaryButton
              label={busy === "email" ? "Logging in…" : "Log in"}
              onPress={logIn}
              busy={busy === "email"}
              disabled={busy === "google"}
            />
          ) : (
            <>
              <Text style={styles.notice}>{NOT_SET_UP}</Text>
              <PrimaryButton label="Continue without an account" onPress={continueAsGuest} />
            </>
          )}
          <View style={authStyles.footer}>
            <Text style={authStyles.footerText}>New here? </Text>
            <TextLink label="Create an account" bold onPress={() => router.push("/signup")} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Logo and the two tilted sample cards. Decorative: the numbers are an illustration. */
function Hero() {
  return (
    <View
      style={styles.hero}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.logoRow}>
        <View style={styles.logo}>
          <FileCheck size={22} color={colors.onAccent} strokeWidth={2} />
        </View>
        <Text style={styles.logoText}>ResumeAI</Text>
      </View>

      <View style={styles.scoreCard}>
        <Svg width={54} height={54} viewBox="0 0 54 54">
          <Circle cx={27} cy={27} r={22} fill="none" stroke={colors.track} strokeWidth={6} />
          <Circle
            cx={27}
            cy={27}
            r={22}
            fill="none"
            stroke={colors.accent}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray="108 138"
            transform="rotate(-90 27 27)"
          />
          <SvgText
            x={27}
            y={32}
            textAnchor="middle"
            fill={colors.white}
            fontFamily={fonts.heading}
            fontSize={15}
          >
            78
          </SvgText>
        </Svg>
        <View style={styles.scoreText}>
          <Text style={styles.capsLabel}>ATS SCORE</Text>
          <Text style={styles.scoreNote}>+18 after fixes</Text>
        </View>
      </View>

      <View style={styles.lineCard}>
        <Text style={[styles.capsLabel, { color: colors.green }]}>IMPROVED LINE</Text>
        <Text style={styles.lineText}>Built a RAG chatbot used by 200+ students</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  page: {
    flexGrow: 1,
    paddingTop: 28,
    paddingHorizontal: space.screenLogin,
    paddingBottom: space.screenLogin,
  },
  intro: { gap: space.md, marginBottom: 26 },
  form: { gap: space.xxl },
  spacer: { flexGrow: 1, minHeight: space.screen },
  notice: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.md,
    color: colors.muted,
    textAlign: "center",
    marginBottom: space.xl,
  },

  hero: { height: 210, position: "relative" },
  logoRow: {
    position: "absolute",
    left: 0,
    top: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { fontFamily: fonts.headingSemibold, fontSize: fontSize.h3, color: colors.text },
  scoreCard: {
    position: "absolute",
    right: 0,
    top: 6,
    width: 168,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: space.xxl,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    transform: [{ rotate: "4deg" }],
  },
  scoreText: { gap: space.xs, flexShrink: 1 },
  capsLabel: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xxs,
    letterSpacing: 0.6,
    color: colors.muted,
  },
  scoreNote: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.text },
  lineCard: {
    position: "absolute",
    right: 54,
    top: 112,
    width: 180,
    backgroundColor: colors.greenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    borderRadius: radius.lg,
    paddingVertical: space.lg,
    paddingHorizontal: space.xl,
    gap: space.xs,
    transform: [{ rotate: "-3deg" }],
  },
  lineText: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    lineHeight: lineHeight.sm,
    color: colors.lineText,
  },
});
