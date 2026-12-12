// Headers: the one on screens opened above the tabs (tools, Admin), and the title
// block at the top of each tab (mobile/design/Tools.html, History.html, Profile.html).
import type { NativeStackHeaderProps } from "expo-router";
import { router } from "expo-router";
import { ArrowLeft, FileCheck } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Typography";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";

export const APP_NAME = "ResumeAI";

/** Round-cornered square button used in headers (back, share, refresh). */
export function HeaderButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** The back button: returns to the tab the screen was opened from. */
function BackButton() {
  return (
    <HeaderButton
      label="Back"
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <ArrowLeft size={22} color={colors.text} strokeWidth={1.9} />
    </HeaderButton>
  );
}

/**
 * Header on screens opened above the tabs: back button, then the title. A screen can
 * add buttons on the right with headerRight, give its own title with a headerTitle
 * function (Admin), or replace the back button with headerLeft (results screens show
 * "Back to the form" there).
 */
export function StackHeader({ options, route }: NativeStackHeaderProps) {
  const insets = useSafeAreaInsets();
  const title = options.title ?? route.name;
  const right = options.headerRight?.({ canGoBack: true }) ?? null;
  // With a button on each side, the title sits in the middle, as in the designs.
  const centered = right !== null;

  return (
    <View style={[styles.header, { paddingTop: insets.top + space.xl }]}>
      {options.headerLeft ? options.headerLeft({ canGoBack: true }) : <BackButton />}

      {typeof options.headerTitle === "function" ? (
        <View style={[styles.titleBox, centered && styles.titleBoxCenter]}>
          {options.headerTitle({ children: title })}
        </View>
      ) : (
        <Text
          style={[styles.title, centered && styles.titleCenter]}
          accessibilityRole="header"
          numberOfLines={1}
        >
          {title}
        </Text>
      )}

      {right}
    </View>
  );
}

/** Logo and app name, at the top of Home. */
export function AppBrand() {
  return (
    <View style={styles.brand}>
      <View style={styles.logo}>
        <FileCheck size={22} color={colors.onAccent} strokeWidth={2} />
      </View>
      <Text style={styles.brandText} accessibilityRole="header">
        {APP_NAME}
      </Text>
    </View>
  );
}

/** Big title and a line under it, at the top of the Tools, History and Profile tabs. */
export function TabTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.tabTitle}>
      <Text style={styles.tabTitleText} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.tabSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    paddingHorizontal: space.screen,
    paddingBottom: space.md,
    backgroundColor: colors.bg,
  },
  headerButton: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontFamily: fonts.headingSemibold,
    fontSize: fontSize.h3,
    color: colors.text,
  },
  titleCenter: { textAlign: "center" },
  titleBox: { flex: 1, flexDirection: "row", alignItems: "center" },
  titleBoxCenter: { justifyContent: "center" },

  brand: { flexDirection: "row", alignItems: "center", gap: space.lg },
  logo: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: fonts.headingSemibold,
    fontSize: fontSize.h3,
    color: colors.text,
  },

  tabTitle: { gap: space.xs, paddingTop: space.md },
  tabTitleText: {
    fontFamily: fonts.heading,
    fontSize: fontSize.tabTitle,
    color: colors.text,
  },
  tabSubtitle: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.muted,
  },
});
