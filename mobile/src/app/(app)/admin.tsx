// Admin dashboard, after mobile/design/Admin.html: Overview, Users, AI models and Feedback tabs.
// Profile lists it only for admins; the backend (ADMIN_EMAILS) refuses everyone else,
// so opening it another way only shows the backend's "not an admin" message.
import { Stack } from "expo-router";
import { RotateCw } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { HeaderButton } from "@/components/AppHeader";
import { Text } from "@/components/Typography";
import AdminFeedback from "@/components/admin/AdminFeedback";
import AdminModels from "@/components/admin/AdminModels";
import AdminOverview from "@/components/admin/AdminOverview";
import AdminUsers from "@/components/admin/AdminUsers";
import { admin } from "@/components/admin/adminStyles";
import {
  getOverview,
  type AdminOverview as Overview,
  type AdminUser,
} from "@/lib/admin";
import { useAuth } from "@/lib/auth";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

const TABS = ["Overview", "Users", "AI models", "Feedback"] as const;
type Tab = (typeof TABS)[number];

export default function AdminScreen() {
  const { user, accessToken } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped by the refresh button; every tab reloads when it changes.
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setError(null);
    getOverview(accessToken).then(
      (data) => !cancelled && setOverview(data),
      (err: Error) => !cancelled && setError(err.message),
    );
    return () => {
      cancelled = true;
    };
    // Not keyed on the token itself: it changes on every refresh of the login.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, reloadKey]);

  function updateUser(id: string, change: Partial<AdminUser>) {
    setOverview(
      (prev) =>
        prev && {
          ...prev,
          users: prev.users.map((u) => (u.id === id ? { ...u, ...change } : u)),
        },
    );
  }

  function removeUser(id: string) {
    setOverview(
      (prev) =>
        prev && { ...prev, users: prev.users.filter((u) => u.id !== id) },
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: ({ children }) => (
            <View style={styles.titleRow}>
              <Text style={styles.title} accessibilityRole="header">
                {children}
              </Text>
              <Text style={[admin.tag, styles.onlyYou]}>ONLY YOU</Text>
            </View>
          ),
          headerRight: () => (
            <HeaderButton label="Refresh" onPress={refresh}>
              <RotateCw size={20} color={colors.text} strokeWidth={1.8} />
            </HeaderButton>
          ),
        }}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((label) => {
            const active = tab === label;
            return (
              <Pressable
                key={label}
                onPress={() => setTab(label)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.tab, active && styles.tabActive]}
              >
                <Text
                  style={[styles.tabText, active && styles.tabTextActive]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!accessToken ? (
          <Message text="Log in with an admin account to see this page." />
        ) : tab === "AI models" ? (
          <AdminModels token={accessToken} reloadKey={reloadKey} />
        ) : tab === "Feedback" ? (
          <AdminFeedback token={accessToken} reloadKey={reloadKey} />
        ) : error ? (
          <Message text={error} onRetry={refresh} />
        ) : !overview ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : tab === "Overview" ? (
          <AdminOverview stats={overview.stats} />
        ) : (
          <AdminUsers
            users={overview.users}
            token={accessToken}
            myId={user?.id ?? null}
            onUpdate={updateUser}
            onDelete={removeUser}
          />
        )}
      </ScrollView>
    </>
  );
}

function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={admin.card}>
      <Text style={admin.error}>{text}</Text>
      {onRetry && (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [admin.smallButton, pressed && admin.pressed]}
        >
          <Text style={admin.smallButtonText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingTop: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: 18,
  },
  loading: { marginTop: space.section },

  titleRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  title: { fontFamily: fonts.heading, fontSize: 20, color: colors.text },
  onlyYou: { backgroundColor: colors.amberSoft, color: colors.amberText },

  tabs: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tab: {
    flex: 1,
    height: 40,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  tabActive: { backgroundColor: colors.accentSoft },
  tabText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.muted,
  },
  tabTextActive: { fontFamily: fonts.bodySemibold, color: colors.white },
});
