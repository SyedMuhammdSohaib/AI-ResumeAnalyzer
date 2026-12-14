import { describe, expect, it } from "vitest";

import { authErrorMessage, siteUrl, supabase } from "@/lib/supabase";

describe("supabase", () => {
  it("is off when the Supabase variables are not set", () => {
    expect(supabase).toBeNull();
  });
});

describe("siteUrl", () => {
  it("builds an address on this site", () => {
    expect(siteUrl("/auth/callback")).toBe(`${window.location.origin}/auth/callback`);
  });
});

describe("authErrorMessage", () => {
  it.each([
    ["Invalid login credentials", "Wrong email or password."],
    ["Email not confirmed", "Please confirm your email first. Check your inbox for the link."],
    [
      "User already registered",
      "An account with this email already exists. Try logging in instead.",
    ],
    ["Email rate limit exceeded", "Too many attempts. Please wait a minute and try again."],
  ])("turns %j into a clear message", (raw, expected) => {
    expect(authErrorMessage({ message: raw })).toBe(expected);
  });

  it("passes other messages through", () => {
    expect(authErrorMessage({ message: "Password should be at least 6 characters." })).toBe(
      "Password should be at least 6 characters.",
    );
  });
});
