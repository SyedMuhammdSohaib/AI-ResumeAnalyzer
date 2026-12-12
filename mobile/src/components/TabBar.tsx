// Bottom tab bar, after the <nav> in mobile/design/Tools.html: four tabs, the active
// one's icon in a light blue pill.
import type { BottomTabBarProps } from "expo-router/tabs";
import {
  Clock,
  House,
  LayoutGrid,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";

// Route names are the file names in src/app/(app)/(tabs)/.
const TABS: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: "Home", icon: House },
  tools: { label: "Tools", icon: LayoutGrid },
  history: { label: "History", icon: Clock },
  profile: { label: "Profile", icon: UserRound },
};

export default function TabBar({
  state,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  return (
    <View
      style={[styles.bar, { height: size.tabBar + insets.bottom, paddingBottom: insets.bottom }]}
      role="tablist"
    >
      {state.routes.map((route, index) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = index === state.index;
        const Icon = tab.icon;

        // Same as the library's own tab bar: let screens react to the press first.
        function onPress() {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            role="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: focused }}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <View style={[styles.pill, focused && styles.pillActive]}>
              <Icon
                size={22}
                color={focused ? colors.link : colors.muted}
                strokeWidth={focused ? 2 : 1.8}
              />
            </View>
            <Text style={[styles.label, focused && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    backgroundColor: colors.navBg,
    borderTopWidth: 1,
    borderTopColor: colors.navBorder,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
  },
  pressed: { opacity: 0.75 },
  pill: {
    width: size.tabPill,
    height: 30,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  pillActive: { backgroundColor: colors.accentSoft },
  label: { fontFamily: fonts.body, fontSize: fontSize.xs, color: colors.muted },
  labelActive: { fontFamily: fonts.bodySemibold, color: colors.link },
});
