// The 6 tools, in the order of the Tools tab (mobile/design/Tools.html).
import {
  ChartNoAxesColumnIncreasing,
  Loader,
  Mail,
  MessageCircle,
  Pencil,
  Search,
  type LucideIcon,
} from "lucide-react-native";

import { colors } from "./theme";

export type Tool = {
  href:
    | "/analyze"
    | "/auto-improve"
    | "/bullet-rewriter"
    | "/cover-letter"
    | "/interview-questions"
    | "/skill-roadmap";
  /** Name on the Tools card and in the tool screen's header. */
  title: string;
  /** Line under the name on the Tools card. */
  description: string;
  icon: LucideIcon;
  /** Icon tile colors on the Tools card. */
  tileBg: string;
  tileFg: string;
};

export const TOOLS: Tool[] = [
  {
    href: "/analyze",
    title: "Resume Analyzer",
    description: "ATS score, strengths, job match",
    icon: Search,
    tileBg: colors.accentSoft,
    tileFg: colors.link,
  },
  {
    href: "/auto-improve",
    title: "Auto-Improve",
    description: "Fix weak lines, get DOCX/PDF",
    icon: Loader,
    tileBg: colors.accentSoft,
    tileFg: colors.link,
  },
  {
    href: "/bullet-rewriter",
    title: "Bullet Rewriter",
    description: "One line, 3 stronger versions",
    icon: Pencil,
    tileBg: colors.purpleSoft,
    tileFg: colors.purpleText,
  },
  {
    href: "/cover-letter",
    title: "Cover Letter",
    description: "Written for the job post",
    icon: Mail,
    tileBg: colors.amberSoft,
    tileFg: colors.amberText,
  },
  {
    href: "/interview-questions",
    title: "Interview Prep",
    description: "Questions + sample answers",
    icon: MessageCircle,
    tileBg: colors.greenBadge,
    tileFg: colors.greenText,
  },
  {
    href: "/skill-roadmap",
    title: "Skill Roadmap",
    description: "Missing skills, free resources",
    icon: ChartNoAxesColumnIncreasing,
    tileBg: colors.purpleSoft,
    tileFg: colors.purpleText,
  },
];
