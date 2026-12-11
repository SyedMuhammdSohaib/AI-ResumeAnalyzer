// Side drawer and the header with the menu button, after mobile/design/Drawer.html
// and mobile/design/HomeNew.html.
import type {
  DrawerContentComponentProps,
  DrawerHeaderProps,
} from "expo-router/drawer";
import {
  Clock,
  FileCheck,
  House,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/Typography";
import { useIsAdmin } from "@/lib/admin";
import { useAuth } from "@/lib/auth";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";
import { TOOLS } from "@/lib/tools";

type Item = { route: string; label: string; icon: LucideIcon };

// Route names are the file names in src/app/(app)/.
const MAIN_ITEMS: Item[] = [
  { route: "index", label: "Home", icon: House },
  ...TOOLS.map((tool) => ({
    route: tool.href.slice(1),
    label: tool.drawerLabel,
    icon: tool.icon,
  })),
];

const OTHER_ITEMS: Item[] = [
  { route: "history", label: "History", icon: Clock },
  { route: "settings", label: "Settings", icon: Settings },
];

// Shown only when the backend's /admin/me says this user is an admin.
const ADMIN_ITEM: Item = { route: "admin", label: "Admin", icon: ShieldCheck };

export const APP_NAME = "ResumeAI";

export function DrawerMenu({ state, navigation }: DrawerContentComponentProps) {
  const { user, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  const admin = useIsAdmin();

  // `navigation` here is the drawer's own (from drawerContent's props). Navigating to
  // another screen closes the drawer by itself, so closeDrawer() is only needed when the
  // tapped item is the screen already open.
  function open(route: string) {
    if (route === current) navigation.closeDrawer();
    else navigation.navigate(route);
  }

  function renderItem(item: Item) {
    const active = item.route === current;
    const Icon = item.icon;
    return (
      <Pressable
        key={item.route}
        onPress={() => open(item.route)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.item,
          active && styles.itemActive,
          pressed && styles.pressed,
        ]}
      >
        <Icon
          size={20}
          color={active ? colors.accent : colors.label}
          strokeWidth={active ? 1.9 : 1.8}
        />
        <Text
          style={[styles.itemText, active && styles.itemTextActive]}
          numberOfLines={1}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.menu,
        {
          paddingTop: insets.top + space.screenLogin,
          paddingBottom: insets.bottom + space.screen,
        },
      ]}
    >
      <View style={styles.brand}>
        <View style={styles.logo}>
          <FileCheck size={22} color={colors.onAccent} strokeWidth={2} />
        </View>
        <View style={styles.brandText}>
          <Text style={styles.appName} numberOfLines={1}>
            {APP_NAME}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email ?? "Guest"}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
      >
        <Text style={styles.menuLabel}>MENU</Text>
        {MAIN_ITEMS.map(renderItem)}
        <View style={styles.divider} />
        {OTHER_ITEMS.map(renderItem)}
        {admin && renderItem(ADMIN_ITEM)}
      </ScrollView>

      <Pressable
        // No closeDrawer() here: logging out removes the whole drawer (the login screen
        // is outside it), and a close action sent to a drawer that is going away is
        // what Metro reported as "CLOSE_DRAWER was not handled".
        onPress={() => void signOut()}
        accessibilityRole="button"
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      >
        <LogOut size={20} color={colors.logout} strokeWidth={1.8} />
        <Text style={styles.logoutText}>
          {user ? "Log out" : "Back to login"}
        </Text>
      </Pressable>
    </View>
  );
}

/** Round-cornered square button used in the header (menu, History, refresh). */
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

/**
 * Header on every drawer screen: menu button, then the title. Home gets a History button
 * on the right; other screens can add their own with the headerRight option, and their
 * own title with a headerTitle function (the Admin screen does both). A headerLeft option
 * replaces the menu button (Analyzer results show a back button there).
 */
export function AppHeader({ navigation, options, route }: DrawerHeaderProps) {
  const insets = useSafeAreaInsets();
  const isHome = route.name === "index";
  const title = isHome ? APP_NAME : (options.title ?? route.name);

  const right = isHome ? (
    <HeaderButton
      label="History"
      onPress={() => navigation.navigate("history")}
    >
      <Clock size={20} color={colors.text} strokeWidth={1.8} />
    </HeaderButton>
  ) : (
    (options.headerRight?.({ canGoBack: false }) ?? null)
  );
  // With a button on each side, the title sits in the middle, as in the designs.
  const centered = right !== null;

  return (
    <View style={[styles.header, { paddingTop: insets.top + space.xl }]}>
      {options.headerLeft ? (
        options.headerLeft({ canGoBack: true })
      ) : (
        <HeaderButton label="Open menu" onPress={() => navigation.openDrawer()}>
          <Menu size={22} color={colors.text} strokeWidth={1.9} />
        </HeaderButton>
      )}

      {typeof options.headerTitle === "function" ? (
        <View
          style={[
            styles.headerTitleBox,
            centered && styles.headerTitleBoxCenter,
          ]}
        >
          {options.headerTitle({ children: title })}
        </View>
      ) : (
        <Text
          style={[styles.headerTitle, centered && styles.headerTitleCenter]}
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

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },

  menu: { flex: 1, paddingHorizontal: space.xxl },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    paddingHorizontal: space.md,
    paddingBottom: space.screen,
    borderBottomWidth: 1,
    borderBottomColor: colors.navBorder,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: { flex: 1, gap: space.xxs },
  appName: {
    fontFamily: fonts.headingSemibold,
    fontSize: fontSize.h3,
    color: colors.text,
  },
  email: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },

  list: { flex: 1 },
  listContent: { paddingBottom: space.md },
  menuLabel: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 1,
    color: colors.menuLabel,
    paddingTop: 18,
    paddingHorizontal: space.xl,
    paddingBottom: space.md,
  },
  item: {
    height: size.drawerItem,
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xxl,
  },
  itemActive: { backgroundColor: colors.accentSoft },
  itemText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.lg,
    color: colors.label,
  },
  itemTextActive: { fontFamily: fonts.bodySemibold, color: colors.white },
  divider: {
    height: 1,
    backgroundColor: colors.navBorder,
    marginVertical: space.xl,
    marginHorizontal: space.md,
  },
  logoutText: {
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.lg,
    color: colors.logout,
  },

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
  headerTitle: {
    flex: 1,
    fontFamily: fonts.headingSemibold,
    fontSize: fontSize.h3,
    color: colors.text,
  },
  headerTitleCenter: { textAlign: "center" },
  headerTitleBox: { flex: 1, flexDirection: "row", alignItems: "center" },
  headerTitleBoxCenter: { justifyContent: "center" },
});
