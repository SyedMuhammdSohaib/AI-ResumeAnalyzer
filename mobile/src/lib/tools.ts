// The 6 tools, in the side drawer's order (mobile/design/Drawer.html).
import {
  ChartNoAxesColumnIncreasing,
  Loader,
  Mail,
  MessageCircle,
  Pencil,
  Search,
  type LucideIcon,
} from "lucide-react-native";

export type Tool = {
  href:
    | "/analyze"
    | "/auto-improve"
    | "/bullet-rewriter"
    | "/cover-letter"
    | "/interview-questions"
    | "/skill-roadmap";
  /** Name in the drawer and in the screen's header. */
  drawerLabel: string;
  description: string;
  icon: LucideIcon;
};

export const TOOLS: Tool[] = [
  {
    href: "/analyze",
    drawerLabel: "Resume Analyzer",
    description: "ATS score & feedback",
    icon: Search,
  },
  {
    href: "/auto-improve",
    drawerLabel: "Auto-Improve",
    description: "Fix weak lines, get DOCX/PDF",
    icon: Loader,
  },
  {
    href: "/bullet-rewriter",
    drawerLabel: "Bullet Rewriter",
    description: "3 stronger versions",
    icon: Pencil,
  },
  {
    href: "/cover-letter",
    drawerLabel: "Cover Letter",
    description: "Tailored to the job",
    icon: Mail,
  },
  {
    href: "/interview-questions",
    drawerLabel: "Interview Questions",
    description: "Questions + sample answers",
    icon: MessageCircle,
  },
  {
    href: "/skill-roadmap",
    drawerLabel: "Skill Roadmap",
    description: "Gaps for your target role",
    icon: ChartNoAxesColumnIncreasing,
  },
];
