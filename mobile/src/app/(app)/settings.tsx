// Settings. No design file: built from the design tokens, like History.
// Profile, where history is kept, the backend server (with a connection check), the app
// version, and Log out.
import Constants from "expo-constants";
import { router } from "expo-router";
import {
  ChevronRight,
  Cloud,
  Info,
  LogOut,
  Server,
  Smartphone,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { Text } from "@/components/Typography";
import { API_BASE, OFFLINE_ERROR } from "@/lib/api";
import { displayName, useAuth } from "@/lib/auth";
import { usesAccount } from "@/lib/history";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";

const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  email: "Email",
};

type Check =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "ok"; ms: number }
  | { state: "error"; message: string };

export default function SettingsScreen() {
  const { enabled, user, signOut } = useAuth();
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const inAccount = usesAccount(user);

  const name = user ? displayName(user) : "Guest";
  const provider = user?.app_metadata?.provider as string | undefined;
  const version = Constants.expoConfig?.version ?? "1.0.0";

  async function checkServer() {
    setCheck({ state: "checking" });
    const started = Date.now();
    try {
      const response = await fetch(`${API_BASE}/health`);
      if (!response.ok)
        throw new Error(
          `The server answered with an error (${response.status}).`,
        );
      setCheck({ state: "ok", ms: Date.now() - started });
    } catch (err) {
      const message =
        err instanceof TypeError ? OFFLINE_ERROR : (err as Error).message;
      setCheck({ state: "error", message });
    }
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
      <View style={[styles.card, styles.profile]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.small} numberOfLines={1}>
            {user?.email ??
              (enabled
                ? "Not logged in"
                : "Accounts are not set up in this app.")}
          </Text>
          <Text
            style={[styles.tag, user ? styles.tagAccount : styles.tagGuest]}
          >
            {user
              ? `Signed in with ${PROVIDER_NAMES[provider ?? "email"] ?? provider}`
              : "Guest"}
          </Text>
        </View>
      </View>

      <Group title="Account">
        <Row
          icon={inAccount ? Cloud : Smartphone}
          title="History"
          detail={
            inAccount
              ? "Saved to your account, the same in the app and on the website."
              : "Saved on this device only."
          }
          onPress={() => router.navigate("/history")}
        />
      </Group>

      <Group title="Server">
        <Row
          icon={Server}
          title="Backend address"
          detail={API_BASE}
          selectable
        />
        <View style={styles.checkRow}>
          <Pressable
            onPress={checkServer}
            disabled={check.state === "checking"}
            accessibilityRole="button"
            accessibilityState={{ busy: check.state === "checking" }}
            style={({ pressed }) => [
              styles.smallButton,
              pressed && styles.pressed,
            ]}
          >
            {check.state === "checking" && (
              <ActivityIndicator size="small" color={colors.text} />
            )}
            <Text style={styles.smallButtonText}>
              {check.state === "checking" ? "Checking…" : "Check connection"}
            </Text>
          </Pressable>
          {check.state === "ok" && (
            <View style={styles.status}>
              <View style={[styles.dot, { backgroundColor: colors.green }]} />
              <Text style={[styles.statusText, { color: colors.green }]}>
                Connected · {check.ms} ms
              </Text>
            </View>
          )}
        </View>
        {check.state === "error" && (
          <Text style={styles.error}>{check.message}</Text>
        )}
        <Text style={styles.small}>
          Set in mobile/.env (EXPO_PUBLIC_API_URL).
        </Text>
      </Group>

      <Group title="About">
        <Row
          icon={Info}
          title="AI Resume Analyzer"
          detail={`Version ${version}`}
        />
      </Group>

      <Pressable
        onPress={() => void signOut()}
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
      >
        <LogOut size={18} color={colors.logout} strokeWidth={1.9} />
        <Text style={styles.logoutText}>
          {user ? "Log out" : "Back to login"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({
  icon: Icon,
  title,
  detail,
  onPress,
  selectable = false,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  onPress?: () => void;
  selectable?: boolean;
}) {
  const content = (
    <>
      <View style={styles.rowIcon}>
        <Icon size={20} color={colors.accent} strokeWidth={1.8} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.small} selectable={selectable}>
          {detail}
        </Text>
      </View>
      {onPress && (
        <ChevronRight size={18} color={colors.placeholder} strokeWidth={2} />
      )}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingTop: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: space.section,
  },
  pressed: { opacity: 0.75 },
  small: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.xl,
  },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xxl,
    padding: space.card,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.heading,
    fontSize: fontSize.h2,
    color: colors.accentText,
  },
  profileText: { flex: 1, gap: space.xs },
  name: {
    fontFamily: fonts.headingSemibold,
    fontSize: fontSize.h3,
    color: colors.text,
  },
  tag: {
    alignSelf: "flex-start",
    marginTop: space.xxs,
    paddingVertical: 3,
    paddingHorizontal: space.md,
    borderRadius: 8,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
  tagAccount: { backgroundColor: colors.greenBadge, color: colors.greenText },
  tagGuest: { backgroundColor: colors.amberSoft, color: colors.amberText },

  group: { gap: space.md },
  groupTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 1,
    color: colors.menuLabel,
    paddingHorizontal: space.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    minHeight: size.touch,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, gap: space.xxs },
  rowTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.text,
  },

  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.xl,
  },
  smallButton: {
    height: 40,
    paddingHorizontal: space.xxl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  smallButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
  status: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md },

  logout: {
    height: size.homeButton,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  logoutText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.logout,
  },
});
