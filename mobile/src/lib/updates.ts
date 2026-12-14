// Over-the-air updates (EAS Update). `eas update --channel preview --environment preview`
// publishes new JavaScript; installed APKs with the same runtime version download it when
// they are opened and run it on the next launch. Profile's "App version" row also lets the
// user check now and restart into the update.
//
// Expo Go, development builds and `npx expo start` do not use EAS Update: there
// `Updates.isEnabled` is false and the row only shows the version.
import Constants from "expo-constants";
import * as Updates from "expo-updates";

/** True in an installed app build that can receive updates. */
export function updatesEnabled(): boolean {
  return Updates.isEnabled;
}

/**
 * "Version 1.0.0", plus the date of the update it is running: "· update of 14 Dec" for a
 * downloaded update, "· built-in" for the code that came with the APK.
 */
export function versionLabel(): string {
  const version = `Version ${Constants.expoConfig?.version ?? "1.0.0"}`;
  if (!Updates.isEnabled) return version;
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return `${version} · built-in`;
  const date = Updates.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${version} · update of ${date}`;
}

/**
 * Asks EAS Update for a newer update for this build and downloads it. "ready" means a
 * restart will run it (that includes going back to the built-in code after a rollback).
 * Throws when the server cannot be reached.
 */
export async function downloadNewUpdate(): Promise<"ready" | "upToDate"> {
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable && !check.isRollBackToEmbedded) return "upToDate";
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew || fetched.isRollBackToEmbedded ? "ready" : "upToDate";
}

/** Restarts the app into the downloaded update. */
export function restartIntoUpdate(): Promise<void> {
  return Updates.reloadAsync();
}
