// Crash and error reports to Sentry. Optional: nothing is sent unless
// EXPO_PUBLIC_SENTRY_DSN is set. Only errors and crashes are sent; no screen recordings,
// screenshots, performance tracing or console logs, and never personal data
// (see sentryScrub.ts).
import * as Sentry from "@sentry/react-native";
import type { ComponentType } from "react";

import { scrubBreadcrumb, scrubEvent } from "./sentryScrub";

export const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() || null;

/** Start Sentry when a DSN is set. Returns whether it started. */
export function initSentry(dsn: string | null = SENTRY_DSN): boolean {
  if (!dsn) return false;
  Sentry.init({
    dsn,
    environment: __DEV__ ? "development" : "production",
    // No IP address, no user. The app never calls Sentry.setUser either.
    sendDefaultPii: false,
    // No screenshots or screen layout with errors: they would show the resume and email.
    attachScreenshot: false,
    attachViewHierarchy: false,
    // Errors only: no tracing, profiling, session recordings or log upload (and the free
    // plan's quota goes to errors). tracesSampleRate and replay rates are left unset on
    // purpose: setting them, even to 0, turns those features on.
    enableLogs: false,
    enableCaptureFailedRequests: false,
    maxBreadcrumbs: 50,
    // Replaces the default breadcrumbs: nothing from console.log, no fetch bodies.
    integrations: [Sentry.breadcrumbsIntegration({ console: false, sentry: false })],
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (crumb) => scrubBreadcrumb(crumb),
  });
  return true;
}

/** Wraps the root layout so crashes in React components are reported (when Sentry is on). */
export function withSentry<P extends object>(Component: ComponentType<P>) {
  if (!SENTRY_DSN) return Component;
  return Sentry.wrap(Component as ComponentType<Record<string, unknown>>) as ComponentType<P>;
}
