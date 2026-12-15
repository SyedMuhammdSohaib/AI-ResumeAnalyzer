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
      "Feedback",
      "Hosting, cookies and tracking",
      "Error reports",
      "Your choices",
    ]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
  });

  it("names every service that receives data, with a link to its policy", () => {
    render(<PrivacyPage />);

    for (const name of ["Groq", "Google Gemini", "OpenRouter", "Supabase", "Vercel", "Sentry"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", expect.stringMatching(/^https:\/\//));
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("says that cover letters are kept in History", () => {
    render(<PrivacyPage />);

    expect(screen.getByText(/interview questions and\s+cover letters/)).toBeInTheDocument();
  });

  it("says feedback never holds the resume or result, and guests are kept by a code", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/A vote never contains your resume, its text, the job description/),
    ).toBeInTheDocument();
    expect(screen.getByText(/one-way code made from your\s+network \(IP\) address/)).toBeInTheDocument();
  });

  it("says error reports never hold the resume or email", () => {
    render(<PrivacyPage />);

    expect(
      screen.getByText(/never contain your resume, its text, the job description, your email/),
    ).toBeInTheDocument();
  });
});
