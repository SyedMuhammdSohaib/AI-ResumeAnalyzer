// Interview questions with sample answers. Used by the Interview Questions screen and by
// History. Built from the design's tokens (there is no design file for it).
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Lightbulb,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useCopy } from "@/components/improve/ImproveParts";
import { Text } from "@/components/Typography";
import { MIME_TYPES, shareFile } from "@/lib/files";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { InterviewPrep, InterviewQuestion } from "@web/types";

type Category = InterviewQuestion["category"];

const CATEGORIES: Category[] = [
  "Technical",
  "Experience",
  "Behavioral",
  "Situational",
];

const CATEGORY_COLORS: Record<
  Category,
  { color: string; backgroundColor: string }
> = {
  Technical: { color: colors.accentText, backgroundColor: colors.accentSoft },
  Experience: { color: colors.greenText, backgroundColor: colors.greenBadge },
  Behavioral: { color: colors.amberText, backgroundColor: colors.amberSoft },
  Situational: { color: colors.purpleText, backgroundColor: colors.purpleSoft },
};

export function interviewText(data: InterviewPrep): string {
  const blocks = data.questions.map(
    (q, i) =>
      `${i + 1}. [${q.category}] ${q.question}\n` +
      `   Why they ask: ${q.why}\n` +
      `   Sample answer: ${q.sample_answer}\n` +
      `   Tip: ${q.tip}`,
  );
  return `Interview questions for ${data.target_role}\n\n${blocks.join("\n\n")}\n`;
}

export async function shareInterview(data: InterviewPrep): Promise<void> {
  await shareFile(
    "interview-questions.txt",
    interviewText(data),
    MIME_TYPES.txt,
  );
}

export default function InterviewResult({
  data,
  showShare = true,
}: {
  data: InterviewPrep;
  /** The Interview screen shares from its header, so it hides this button. */
  showShare?: boolean;
}) {
  const [category, setCategory] = useState<Category | "All">("All");
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [copiedAll, copyAll] = useCopy();
  const present = CATEGORIES.filter((c) =>
    data.questions.some((q) => q.category === c),
  );
  const allShown = shown.size === data.questions.length;

  function toggle(index: number) {
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  async function share() {
    setError(null);
    try {
      await shareInterview(data);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <View style={styles.results}>
      <View style={styles.card}>
        <Text style={styles.kicker}>Interview questions for</Text>
        <Text style={styles.role}>{data.target_role}</Text>
        <Text style={styles.small}>
          Practice first: answer each question out loud, then open the sample
          answer. Replace placeholders like [X]% with your real numbers.
        </Text>
        <View style={styles.buttons}>
          <SmallButton
            label={allShown ? "Hide all answers" : "Show all answers"}
            onPress={() =>
              setShown(
                allShown ? new Set() : new Set(data.questions.map((_, i) => i)),
              )
            }
          />
          <SmallButton
            label={copiedAll ? "Copied" : "Copy all"}
            done={copiedAll}
            onPress={() => void copyAll(interviewText(data))}
          />
          {showShare && (
            <SmallButton label="Share .txt" onPress={() => void share()} />
          )}
        </View>
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {present.length > 1 && (
        <View style={styles.filters} accessibilityRole="radiogroup">
          {(["All", ...present] as const).map((c) => {
            const active = category === c;
            const count =
              c === "All"
                ? data.questions.length
                : data.questions.filter((q) => q.category === c).length;
            return (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.filter, active && styles.filterActive]}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {c} · {count}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {data.questions.map((q, i) =>
        category !== "All" && q.category !== category ? null : (
          <QuestionCard
            key={i}
            number={i + 1}
            q={q}
            open={shown.has(i)}
            onToggle={() => toggle(i)}
          />
        ),
      )}
    </View>
  );
}

function QuestionCard({
  number,
  q,
  open,
  onToggle,
}: {
  number: number;
  q: InterviewQuestion;
  open: boolean;
  onToggle: () => void;
}) {
  const [copied, copy] = useCopy();
  const tag = CATEGORY_COLORS[q.category] ?? CATEGORY_COLORS.Technical;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.number}>
          <Text style={styles.numberText}>{number}</Text>
        </View>
        <Text style={[styles.tag, tag]}>{q.category}</Text>
      </View>
      <Text style={styles.question}>{q.question}</Text>
      <Text style={styles.small}>{q.why}</Text>

      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
      >
        <Text style={styles.toggleText}>
          {open ? "Hide sample answer" : "Show sample answer"}
        </Text>
        {open ? (
          <ChevronUp size={18} color={colors.link} strokeWidth={2} />
        ) : (
          <ChevronDown size={18} color={colors.link} strokeWidth={2} />
        )}
      </Pressable>

      {open && (
        <>
          <View style={styles.answer}>
            <View style={styles.answerHead}>
              <Text style={styles.answerTag}>SAMPLE ANSWER</Text>
              <Pressable
                onPress={() => void copy(q.sample_answer)}
                accessibilityRole="button"
                accessibilityLabel={copied ? "Copied" : "Copy sample answer"}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.copy,
                  pressed && styles.pressed,
                ]}
              >
                {copied ? (
                  <Check size={16} color={colors.green} strokeWidth={2.2} />
                ) : (
                  <Copy size={16} color={colors.text} strokeWidth={1.8} />
                )}
              </Pressable>
            </View>
            <Text style={styles.answerText} selectable>
              {q.sample_answer}
            </Text>
          </View>
          {q.tip ? (
            <View style={styles.tip}>
              <Lightbulb size={16} color={colors.amberText} strokeWidth={1.9} />
              <Text style={styles.tipText}>{q.tip}</Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

function SmallButton({
  label,
  onPress,
  done = false,
}: {
  label: string;
  onPress: () => void;
  done?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
    >
      {done && <Check size={14} color={colors.green} strokeWidth={2.4} />}
      <Text style={styles.smallButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  results: { gap: 16 },
  pressed: { opacity: 0.75 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.lg,
  },
  kicker: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.sm,
    color: colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  role: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  small: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  error: { fontFamily: fonts.body, fontSize: fontSize.md, color: colors.red },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  smallButton: {
    height: 36,
    paddingHorizontal: space.xl,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  smallButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.text,
  },

  filters: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  filter: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: "center",
  },
  filterActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  filterText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },
  filterTextActive: { fontFamily: fonts.bodySemibold, color: colors.white },

  head: { flexDirection: "row", alignItems: "center", gap: space.lg },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontFamily: fonts.heading,
    fontSize: fontSize.md,
    color: colors.link,
  },
  tag: {
    paddingVertical: 3,
    paddingHorizontal: space.md,
    borderRadius: 8,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
  question: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xl,
    lineHeight: 22,
    color: colors.text,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    minHeight: 36,
  },
  toggleText: {
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.md,
    color: colors.link,
  },
  answer: {
    gap: space.sm,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: space.xl,
  },
  answerHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  answerTag: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 0.8,
    color: colors.green,
  },
  copy: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  answerText: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 20,
    color: colors.white,
  },
  tip: {
    flexDirection: "row",
    gap: space.md,
    backgroundColor: colors.tipBg,
    borderWidth: 1,
    borderColor: colors.tipBorder,
    borderRadius: radius.md,
    padding: space.xl,
  },
  tipText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.tipBody,
  },
});
