import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { Language } from "@web/types";
import type { PickedFile } from "./api";

// Shared by every screen so the resume is picked once and reused by each tool,
// like frontend/components/ResumeContext.tsx.
type ResumeState = {
  file: PickedFile | null;
  setFile: (file: PickedFile | null) => void;
  jobDescription: string;
  setJobDescription: (text: string) => void;
  /** Feedback language. Saved on the device, so it stays after the app is closed. */
  language: Language;
  setLanguage: (language: Language) => void;
};

const LANGUAGE_KEY = "resume-analyzer-language-v1";
export const LANGUAGES: readonly Language[] = ["English", "Roman Urdu", "Urdu", "Hindi"];

function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

const ResumeContext = createContext<ResumeState | null>(null);

export function ResumeProvider({ children }: { children: React.ReactNode }) {
  const [file, setFile] = useState<PickedFile | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [language, setLanguageState] = useState<Language>("English");

  // Load the saved language once. English until then (and if nothing was saved).
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LANGUAGE_KEY).then(
      (saved) => {
        if (!cancelled && isLanguage(saved)) setLanguageState(saved);
      },
      () => {
        /* unreadable storage: keep English */
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    AsyncStorage.setItem(LANGUAGE_KEY, next).catch((err) =>
      // A failed save only means the choice is not remembered next time.
      console.warn("Could not save the feedback language:", err),
    );
  }, []);

  return (
    <ResumeContext.Provider
      value={{ file, setFile, jobDescription, setJobDescription, language, setLanguage }}
    >
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume(): ResumeState {
  const state = useContext(ResumeContext);
  if (!state) throw new Error("useResume must be used inside <ResumeProvider>");
  return state;
}
