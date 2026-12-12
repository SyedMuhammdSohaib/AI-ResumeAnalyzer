// The four bottom tabs. Each tab draws its own title at the top (see TabTitle and
// AppBrand in components/AppHeader); the header here only keeps content below the
// phone's status bar.
import { Tabs } from "expo-router/tabs";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import TabBar from "@/components/TabBar";
import { colors } from "@/lib/theme";

function StatusBarSpace() {
  const insets = useSafeAreaInsets();
  return <View style={{ height: insets.top, backgroundColor: colors.bg }} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      // Android back from another tab goes to Home; from Home it leaves the app.
      backBehavior="firstRoute"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        header: () => <StatusBarSpace />,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="tools" options={{ title: "Tools" }} />
      <Tabs.Screen name="history" options={{ title: "History" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
