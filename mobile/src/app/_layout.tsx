import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { AuthProvider, useAuth } from "@/lib/auth";
import { initSentry, withSentry } from "@/lib/monitoring";
import { ResumeProvider } from "@/lib/resume";
import { colors, fonts } from "@/lib/theme";

// Crash reports, only when EXPO_PUBLIC_SENTRY_DSN is set. Started before anything renders.
initSentry();

// Keep the splash screen up until the fonts and the saved login are ready.
void SplashScreen.preventAutoHideAsync();

export default withSentry(RootLayout);

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  // A font that fails to load falls back to the system font; the app still opens.
  if (!fontsLoaded && !fontError) return null;

  return (
    <AuthProvider>
      <ResumeProvider>
        <StatusBar style="light" />
        <RootStack />
      </ResumeProvider>
    </AuthProvider>
  );
}

function RootStack() {
  const { loading, user, guest } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hide();
  }, [loading]);

  if (loading) return null;

  // The app always opens on the login screen. Without Supabase keys in .env, the login
  // screen offers "Continue without an account" instead.
  const loggedIn = user !== null || guest;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.headingSemibold },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={loggedIn} redirectTo="login">
        {/* The four tabs, and the tools and Admin opened above them. */}
        <Stack.Screen name="(app)" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
    </Stack>
  );
}
