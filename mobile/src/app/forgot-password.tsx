// Forgot password. Not in the design files, so it reuses the Login screen's pieces and styles.
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AuthField,
  BackHeader,
  ErrorMessage,
  PrimaryButton,
  authStyles,
} from "@/components/AuthParts";
import { Text } from "@/components/Typography";
import { SITE_URL, authErrorMessage, supabase } from "@/lib/supabase";
import { colors, space } from "@/lib/theme";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function send() {
    if (!supabase || busy) return;
    if (!email.trim()) {
      setError("Enter your email.");
      return;
    }
    setBusy(true);
    setError(null);
    // The reset link opens the website's /reset-password page, where the new password is set.
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      SITE_URL ? { redirectTo: `${SITE_URL}/reset-password` } : undefined,
    );
    setBusy(false);
    if (error) setError(authErrorMessage(error));
    else setSent(true);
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
          <BackHeader title="Reset password" />

          {sent ? (
            <View style={authStyles.card}>
              <Text style={authStyles.cardTitle}>Check your email</Text>
              <Text style={authStyles.cardText}>
                If an account exists for <Text style={authStyles.strong}>{email.trim()}</Text>, we
                sent a link to reset the password. Open it, choose a new password on the website,
                then log in here.
              </Text>
              <PrimaryButton label="Back to log in" onPress={() => router.replace("/login")} />
            </View>
          ) : (
            <>
              <Text style={authStyles.subtitle}>
                Enter your email and we will send you a link to reset your password.
              </Text>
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
                  onSubmitEditing={send}
                  returnKeyType="send"
                />
                <ErrorMessage text={error} />
              </View>
              <View style={styles.spacer} />
              <PrimaryButton
                label={busy ? "Sending…" : "Send reset link"}
                onPress={send}
                busy={busy}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  page: {
    flexGrow: 1,
    paddingTop: space.screen,
    paddingHorizontal: space.screenLogin,
    paddingBottom: space.screenLogin,
    gap: space.section,
  },
  form: { gap: space.xxl },
  spacer: { flexGrow: 1 },
});
