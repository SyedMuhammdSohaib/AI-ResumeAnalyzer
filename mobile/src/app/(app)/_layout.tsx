// Every screen after login lives in this side drawer. Login, signup and forgot password
// are outside this folder, so the drawer never shows before login.
import { Drawer } from "expo-router/drawer";

import { AppHeader, DrawerMenu } from "@/components/AppDrawer";
import { colors, size } from "@/lib/theme";
import { TOOLS } from "@/lib/tools";

export default function AppLayout() {
  return (
    <Drawer
      // Android back from any screen goes to Home; from Home it leaves the app.
      backBehavior="firstRoute"
      drawerContent={(props) => <DrawerMenu {...props} />}
      screenOptions={{
        header: (props) => <AppHeader {...props} />,
        drawerType: "front",
        drawerStyle: {
          width: size.drawer,
          backgroundColor: colors.navBg,
          borderRightWidth: 1,
          borderRightColor: colors.navBorder,
          borderTopRightRadius: 24,
          borderBottomRightRadius: 24,
        },
        overlayColor: colors.overlay,
        swipeEnabled: true,
        // Swipe from the left edge to open.
        swipeEdgeWidth: 40,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Drawer.Screen name="index" options={{ title: "Home" }} />
      {TOOLS.map((tool) => (
        <Drawer.Screen
          key={tool.href}
          name={tool.href.slice(1)}
          options={{ title: tool.drawerLabel }}
        />
      ))}
      <Drawer.Screen name="history" options={{ title: "History" }} />
      <Drawer.Screen name="settings" options={{ title: "Settings" }} />
      {/* Listed in the menu only for admins; the backend refuses everyone else anyway. */}
      <Drawer.Screen name="admin" options={{ title: "Admin" }} />
    </Drawer>
  );
}
