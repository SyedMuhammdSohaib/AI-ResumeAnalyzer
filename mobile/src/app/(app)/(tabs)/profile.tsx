// Profile tab, after mobile/design/Profile.html: who is logged in, three stats (analyses,
// best score, AI requests left today), settings rows, Privacy Policy (when the website's
// address is set), Admin (only for admins), Log out.
import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Info,
  Languages,
  LogOut,
  Server,
  ShieldCheck,
  Star,
  type LucideIcon,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { TabTitle } from "@/components/AppHeader";
import LanguagePicker from "@/components/LanguagePicker";
import RateApp from "@/components/RateApp";
import { Text } from "@/components/Typography";
import { useIsAdmin } from "@/lib/admin";
import { API_BASE, OFFLINE_ERROR, getUsage, type UsageToday } from "@/lib/api";
import { displayName, useAuth } from "@/lib/auth";
import { loadHistory } from "@/lib/history";
import { privacyPolicyUrl } from "@/lib/links";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import {
  downloadNewUpdate,
  restartIntoUpdate,
  updatesEnabled,
  versionLabel,
} from "@/lib/updates";

const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  email: "email",
};

type Server =
  | { state: "checking" }
  | { state: "ok"; ms: number }
  | { state: "error"; message: string };

type AppUpdate = "idle" | "checking" | "upToDate" | "ready" | "error";

type Stats = { analyses: number; best: number | null };

const PRIVACY_URL = privacyPolicyUrl();

export default function ProfileScreen() {
  const { enabled, loading: authLoading, user, signOut } = useAuth();
  const { language, setLanguage } = useResume();
  const admin = useIsAdmin();
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState<UsageToday | null>(null);
  const [server, setServer] = useState<Server>({ state: "checking" });
  const [languageOpen, setLanguageOpen] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  const [appUpdate, setAppUpdate] = useState<AppUpdate>("idle");
  const userId = user?.id ?? null;

  const name = user ? displayName(user) : "Guest";
  const provider = user?.app_metadata?.provider as string | undefined;

  // Only in an installed build: first tap checks and downloads, the next one restarts.
  async function onAppVersion() {
    if (appUpdate === "checking") return;
    if (appUpdate === "ready") {
      try {
        await restartIntoUpdate();
      } catch {
        setAppUpdate("error");
      }
      return;
    }
    setAppUpdate("checking");
    try {
      setAppUpdate(await downloadNewUpdate());
    } catch {
      setAppUpdate("error");
    }
  }

  const checkServer = useCallback(async () => {
    setServer({ state: "checking" });
    const started = Date.now();
    try {
      const response = await fetch(`${API_BASE}/health`);
      if (!response.ok)
        throw new Error(`The server answered with an error (${response.status}).`);
      setServer({ state: "ok", ms: Date.now() - started });
    } catch (err) {
      const message = err instanceof TypeError ? OFFLINE_ERROR : (err as Error).message;
      setServer({ state: "error", message });
    }
  }, []);

  // Fresh numbers every time the tab comes into view (e.g. after running a tool).
  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;
      let cancelled = false;
      loadHistory(user).then(
        (list) => {
          if (cancelled) return;
          const scores = list.flatMap((e) =>
            e.kind === "analysis" ? [e.result.ats_score] : [],
          );
          setStats({
            analyses: scores.length,
            best: scores.length ? Math.max(...scores) : null,
          });
        },
        () => !cancelled && setStats({ analyses: 0, best: null }),
      );
      getUsage().then(
        (u) => !cancelled && setUsage(u),
        () => !cancelled && setUsage(null),
      );
      void checkServer();
      return () => {
        cancelled = true;
      };
      // Keyed on the user id: the user object is replaced on every token refresh.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authLoading, userId, checkServer]),
  );

  const serverText =
    server.state === "checking"
      ? "Checking…"
      : server.state === "ok"
        ? `Connected · ${server.ms} ms`
        : "Not reachable. Tap to try again.";

  const appVersionText = {
    idle: updatesEnabled() ? `${versionLabel()} · Tap to check for updates` : versionLabel(),
    checking: "Checking for updates…",
    upToDate: `${versionLabel()} · Up to date`,
    ready: "Update downloaded. Tap to restart.",
    error: "Could not check for updates. Check the internet and tap to try again.",
  }[appUpdate];

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
      <TabTitle title="Profile" />

      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.small} numberOfLines={1}>
            {user?.email ??
              (enabled ? "Not logged in" : "Accounts are not set up in this app.")}
          </Text>
          <Text style={[styles.tag, !user && styles.tagGuest]}>
            {user
              ? `Signed in with ${PROVIDER_NAMES[provider ?? "email"] ?? provider}`
              : "Guest"}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Stat value={stats ? String(stats.analyses) : "…"} label="Analyses" />
        <Stat
          value={stats ? (stats.best === null ? "—" : String(stats.best)) : "…"}
          label="Best score"
        />
        <Stat value={leftToday(usage)} label="Left today" />
      </View>

      <View style={styles.list}>
        <Row
          icon={Languages}
          title="Feedback language"
          detail={language}
          open={languageOpen}
          onPress={() => setLanguageOpen((o) => !o)}
        />
        {languageOpen && (
          <View style={styles.languages}>
            <LanguagePicker
              value={language}
              onChange={(l) => {
                setLanguage(l);
                setLanguageOpen(false);
              }}
            />
          </View>
        )}
        <Divider />
        <Row
          icon={Server}
          title="Server"
          detail={serverText}
          detailColor={server.state === "error" ? colors.red : undefined}
          onPress={() => void checkServer()}
        />
        <Divider />
        <Row
          icon={Info}
          title="App version"
          detail={appVersionText}
          detailColor={appUpdate === "error" ? colors.red : undefined}
          badge={appUpdate === "ready" ? "NEW" : undefined}
          onPress={updatesEnabled() ? () => void onAppVersion() : undefined}
        />
        <Divider />
        <Row
          icon={Star}
          title="Rate the app"
          detail="Stars and a comment, once a day"
          open={rateOpen}
          onPress={() => setRateOpen((o) => !o)}
        />
        {rateOpen && <RateApp />}
        {PRIVACY_URL && (
          <>
            <Divider />
            <Row
              icon={FileText}
              title="Privacy Policy"
              detail="What the app collects and where it is kept"
              onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
            />
          </>
        )}
        {admin && (
          <>
            <Divider />
            <Row
              icon={ShieldCheck}
              title="Admin dashboard"
              detail="Users, usage, AI models"
              badge="ONLY YOU"
              onPress={() => router.push("/admin")}
            />
          </>
        )}
      </View>
      {server.state === "error" && <Text style={styles.error}>{server.message}</Text>}

      <Pressable
        onPress={() => void signOut()}
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
      >
        <LogOut size={18} color={colors.logout} strokeWidth={1.9} />
        <Text style={styles.logoutText}>{user ? "Log out" : "Back to login"}</Text>
      </Pressable>
    </ScrollView>
  );
}

/** "15/20", "No limit", or "—" while unknown (offline, or limits not set up). */
function leftToday(usage: UsageToday | null): string {
  if (!usage) return "—";
  if (usage.limit === null) return "No limit";
  if (usage.remaining === null) return "—";
  return `${usage.remaining}/${usage.limit}`;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

function Row({
  icon: Icon,
  title,
  detail,
  detailColor,
  badge,
  open,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  detailColor?: string;
  badge?: string;
  /** For a row that opens something below it: points down while open. */
  open?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={styles.rowIcon}>
        <Icon size={18} color={colors.link} strokeWidth={1.8} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={[styles.small, detailColor ? { color: detailColor } : null]}>
          {detail}
        </Text>
      </View>
      {badge && <Text style={styles.badge}>{badge}</Text>}
      {onPress &&
        (open ? (
          <ChevronDown size={18} color={colors.muted} strokeWidth={2} />
        ) : (
          <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
        ))}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${detail}`}
      accessibilityState={open === undefined ? undefined : { expanded: open }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingTop: space.xl,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: 16,
  },
  pressed: { opacity: 0.75 },
  small: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },

  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xxl,
    padding: space.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: fonts.heading, fontSize: fontSize.h2, color: colors.accentText },
  profileText: { flex: 1, gap: 3 },
  name: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xl, color: colors.text },
  tag: {
    alignSelf: "flex-start",
    marginTop: space.xs,
    paddingVertical: space.xxs,
    paddingHorizontal: space.md,
    borderRadius: 8,
    overflow: "hidden",
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    backgroundColor: colors.accentSoft,
    color: colors.accentText,
  },
  tagGuest: { backgroundColor: colors.amberSoft, color: colors.amberText },

  stats: { flexDirection: "row", gap: space.lg },
  stat: {
    flex: 1,
    gap: space.xxs,
    padding: space.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  statValue: { fontFamily: fonts.heading, fontSize: 20, color: colors.text },
  statLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: colors.muted },

  list: {
    paddingVertical: space.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xxl,
    minHeight: 56,
    paddingVertical: space.md,
    paddingHorizontal: space.xxl,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, gap: space.xxs },
  rowTitle: { fontFamily: fonts.bodyMedium, fontSize: fontSize.base, color: colors.text },
  badge: {
    paddingVertical: space.xxs,
    paddingHorizontal: 7,
    borderRadius: 7,
    overflow: "hidden",
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xxs,
    backgroundColor: colors.amberSoft,
    color: colors.amberText,
  },
  languages: { paddingHorizontal: space.xxl, paddingBottom: space.xl },
  divider: {
    height: 1,
    backgroundColor: colors.navBorder,
    marginHorizontal: space.xxl,
  },

  logout: {
    height: 52,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  logoutText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.lg, color: colors.logout },
});
