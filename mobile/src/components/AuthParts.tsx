// Pieces of the login, sign up and forgot-password screens, styled after
// mobile/design/design/Login.html.
import { router } from "expo-router";
import { ChevronLeft, Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type TextInputProps } from "react-native";
import { Text, TextInput } from "./Typography";
import Svg, { Path } from "react-native-svg";

import { colors, fonts, fontSize, lineHeight, radius, size, space } from "@/lib/theme";

export const MIN_PASSWORD_LENGTH = 8;

/** Labelled input. `password` adds the show/hide eye button; `action` sits right of the label. */
export function AuthField({
  label,
  hint,
  action,
  password = false,
  ...input
}: TextInputProps & {
  label: string;
  hint?: string;
  action?: React.ReactNode;
  password?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>
          {label}
          {hint ? <Text style={styles.hint}> ({hint})</Text> : null}
        </Text>
        {action}
      </View>
      <View>
        <TextInput
          style={[styles.input, password && styles.inputWithButton]}
          placeholderTextColor={colors.placeholder}
          autoCorrect={false}
          accessibilityLabel={label}
          secureTextEntry={password && !shown}
          {...input}
        />
        {password && (
          <Pressable
            onPress={() => setShown((s) => !s)}
            accessibilityRole="button"
            accessibilityLabel={shown ? "Hide password" : "Show password"}
            style={styles.eye}
            hitSlop={4}
          >
            {shown ? (
              <EyeOff size={20} color={colors.muted} strokeWidth={1.8} />
            ) : (
              <Eye size={20} color={colors.muted} strokeWidth={1.8} />
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** The big blue button at the bottom of the screen. */
export function PrimaryButton({
  label,
  onPress,
  busy = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  const off = busy || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed }) => [styles.primary, off && styles.disabled, pressed && styles.pressed]}
    >
      {busy && <ActivityIndicator color={colors.onAccent} />}
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

/** White "Continue with Google" button with the colored G. */
export function GoogleButton({
  label,
  onPress,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.google, busy && styles.disabled, pressed && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={colors.googleText} /> : <GoogleLogo />}
      <Text style={styles.googleText}>{label}</Text>
    </Pressable>
  );
}

// Google's "G" (brand icons are not in lucide), from the design's SVG.
function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <Path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
      <Path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
      />
    </Svg>
  );
}

/** "──── or with email ────" */
export function OrDivider() {
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>or with email</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

/** A link-styled text button. */
export function TextLink({
  label,
  onPress,
  bold = false,
}: {
  label: string;
  onPress: () => void;
  bold?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8}>
      {({ pressed }) => (
        <Text style={[styles.link, bold && styles.linkBold, pressed && styles.linkPressed]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** Back arrow + title, as at the top of the design's inner screens. */
export function BackHeader({ title }: { title: string }) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
      >
        <ChevronLeft size={22} color={colors.text} strokeWidth={1.8} />
      </Pressable>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

export function ErrorMessage({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text style={styles.error} accessibilityLiveRegion="assertive">
      {text}
    </Text>
  );
}

export const authStyles = StyleSheet.create({
  headline: {
    fontFamily: fonts.heading,
    fontSize: fontSize.score,
    lineHeight: lineHeight.headline,
    letterSpacing: -0.6,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: lineHeight.lg,
    color: colors.muted,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    marginTop: 16,
  },
  footerText: { fontFamily: fonts.body, fontSize: fontSize.base, color: colors.muted },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.xxl,
    padding: space.card,
    gap: space.xl,
  },
  cardTitle: { fontFamily: fonts.bodySemibold, fontSize: fontSize.lg, color: colors.text },
  cardText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.base,
    color: colors.muted,
  },
  strong: { fontFamily: fonts.bodySemibold, color: colors.text },
});

const styles = StyleSheet.create({
  field: { gap: space.sm },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: colors.label },
  hint: { fontFamily: fonts.body, color: colors.muted },
  input: {
    height: size.input,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: fontSize.lg,
  },
  inputWithButton: { paddingRight: 52 },
  eye: {
    position: "absolute",
    right: 4,
    top: 3,
    width: size.touch,
    height: size.touch,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: {
    height: size.primaryButton,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  primaryText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xl, color: colors.onAccent },
  google: {
    height: size.googleButton,
    borderRadius: radius.lg,
    backgroundColor: colors.googleBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
  },
  googleText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.lg, color: colors.googleText },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  divider: { flexDirection: "row", alignItems: "center", gap: space.xl, marginVertical: 18 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  link: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: colors.link },
  linkBold: { fontFamily: fonts.bodySemibold, fontSize: fontSize.base },
  linkPressed: { color: colors.white },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  back: {
    width: size.touch,
    height: size.touch,
    borderRadius: size.touch / 2,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -10,
  },
  title: { fontFamily: fonts.heading, fontSize: fontSize.h2, color: colors.text },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: lineHeight.base,
    color: colors.red,
  },
});
