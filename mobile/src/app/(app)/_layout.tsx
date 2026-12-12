// Every screen after login. The four tabs (Home, Tools, History, Profile) are one entry of
// this stack; the tools and Admin open above them with a back button. Login, signup and
// forgot password are outside this folder, so neither the tabs nor these screens show
// before login.
import { Stack } from "expo-router";

import { StackHeader } from "@/components/AppHeader";
import { colors } from "@/lib/theme";
import { TOOLS } from "@/lib/tools";

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        header: (props) => <StackHeader {...props} />,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      {TOOLS.map((tool) => (
        <Stack.Screen
          key={tool.href}
          name={tool.href.slice(1)}
          options={{ title: tool.title }}
        />
      ))}
      {/* Opened from Profile, only for admins; the backend refuses everyone else anyway. */}
      <Stack.Screen name="admin" options={{ title: "Admin" }} />
    </Stack>
  );
}
