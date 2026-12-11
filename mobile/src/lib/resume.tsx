import { createContext, useContext, useState } from "react";

import type { Language } from "@web/types";
import type { PickedFile } from "./api";

// Shared by every screen so the resume is picked once and reused by each tool,
// like frontend/components/ResumeContext.tsx.
type ResumeState = {
  file: PickedFile | null;
  setFile: (file: PickedFile | null) => void;
  jobDescription: string;
  setJobDescription: (text: string) => void;
  language: Language;
  setLanguage: (language: Language) => void;
};

const ResumeContext = createContext<ResumeState | null>(null);

export function ResumeProvider({ children }: { children: React.ReactNode }) {
  const [file, setFile] = useState<PickedFile | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [language, setLanguage] = useState<Language>("English");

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
