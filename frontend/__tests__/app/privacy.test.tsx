import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPage from "@/app/privacy/page";

describe("Privacy Policy page", () => {
  it("has a section for each kind of data and for the Android app", () => {
    render(<PrivacyPage />);

    for (const heading of [
      "Your resume",
      "History",
      "Accounts (optional)",
      "The Android app",
      "Hosting, cookies and tracking",
      "Your choices",
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
  });

  it("names every service that receives data, with a link to its policy", () => {
    render(<PrivacyPage />);

    for (const name of ["Groq", "Google Gemini", "OpenRouter", "Supabase", "Vercel"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", expect.stringMatching(/^https:\/\//));
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("says that cover letters are kept in History", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(/interview questions and\s+cover letters/)).toBeInTheDocument();
  });
});
