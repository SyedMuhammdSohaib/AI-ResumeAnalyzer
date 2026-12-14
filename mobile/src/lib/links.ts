// Pages on the website that the app links to.
import { SITE_URL } from "./supabase";

/** The website's Privacy Policy, or null when EXPO_PUBLIC_SITE_URL is not set (hide the link). */
export function privacyPolicyUrl(siteUrl: string | null = SITE_URL): string | null {
  return siteUrl ? `${siteUrl}/privacy` : null;
}
