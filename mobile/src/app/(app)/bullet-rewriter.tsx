// Bullet Rewriter. No design file: built from the Analyze / Auto-Improve designs' parts.
// One weak line in, 3 stronger versions out. No resume upload needed.
import { Check, Copy, CornerLeftUp, Sparkles } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";

import {
  Field,
  FieldLabel,
  JobDescriptionField,
} from "@/components/form/FormParts";
import HelpfulPrompt from "@/components/HelpfulPrompt";
import { useCopy } from "@/components/improve/ImproveParts";
import { Text, TextInput } from "@/components/Typography";
import { postApi } from "@/lib/api";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";
import type { RewriteResult } from "@web/types";

// Must match RewriteRequest.text in the backend (3 to 1000 characters).
const MIN_LENGTH = 3;
const MAX_LENGTH = 1000;

const EXAMPLES = [
  "Responsible for the company website.",
  "Worked on a chatbot using Python.",
  "Helped the team with testing.",
];

export default function BulletRewriterScreen() {
  const { jobDescription } = useResume();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    line: string;
    options: string[];
  } | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const resultsY = useRef(0);

  const ready = text.trim().length >= MIN_LENGTH;

  async function rewrite() {
    if (!ready || loading) return;
    const line = text.trim();
    setLoading(true);
    setError(null);
    try {
      const { options } = await postApi<RewriteResult>("/rewrite", {
        text: line,
        job_description: jobDescription.trim() || null,
      });
      setResult({ line, options });
      // Bring the new versions into view.
      setTimeout(
        () =>
          scrollRef.current?.scrollTo({ y: resultsY.current, animated: true }),
        100,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  /** Puts an option back in the box, to polish it further. */
  function polishOption(option: string) {
    setText(option.slice(0, MAX_LENGTH));
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.intro}>
          Paste one weak line from your resume and get 3 stronger,
          results-focused versions. No upload needed.
        </Text>

        <Field>
          <FieldLabel>1. Your resume line</FieldLabel>
          <TextInput
            style={styles.textarea}
            multiline
            maxLength={MAX_LENGTH}
            placeholder="e.g. I was responsible for managing the company website"
            placeholderTextColor={colors.placeholder}
            value={text}
            onChangeText={setText}
            textAlignVertical="top"
            editable={!loading}
            accessibilityLabel="Resume line"
          />
          <View style={styles.underBox}>
            <Text style={styles.hint}>
              {text.length === 0
                ? "Or try an example:"
                : "Max one line or bullet."}
            </Text>
            <Text style={styles.hint}>
              {text.length} / {MAX_LENGTH}
            </Text>
          </View>
          {text.length === 0 && (
            <View style={styles.examples}>
              {EXAMPLES.map((example) => (
                <Pressable
                  key={example}
                  onPress={() => setText(example)}
                  accessibilityRole="button"
                  accessibilityLabel={`Use example: ${example}`}
                  style={({ pressed }) => [
                    styles.example,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.exampleText} numberOfLines={1}>
                    {example}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </Field>

        <Field>
          <FieldLabel note="(optional)">2. Job description</FieldLabel>
          <JobDescriptionField
            disabled={loading}
            placeholder="Paste the job post to tailor the rewrites to it"
          />
        </Field>

        <View style={styles.submit}>
          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            onPress={rewrite}
            disabled={!ready || loading}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready || loading, busy: loading }}
            style={({ pressed }) => [
              styles.mainButton,
              (!ready || loading) && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Sparkles size={20} color={colors.onAccent} strokeWidth={2} />
            )}
            <Text style={styles.mainButtonText}>
              {loading
                ? "Rewriting…"
                : result
                  ? "Rewrite again"
                  : "Rewrite line"}
            </Text>
          </Pressable>
          <Text style={styles.caption}>
            {loading
              ? "Writing 3 stronger versions…"
              : "Replace placeholders like [X]% with your real numbers."}
          </Text>
        </View>

        {result && (
          <View
            style={styles.results}
            onLayout={(e) => {
              resultsY.current = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.card}>
              <Text style={[styles.tag, styles.beforeTag]}>YOUR LINE</Text>
              <Text style={styles.beforeText}>{result.line}</Text>
            </View>
            {result.options.map((option, i) => (
              <OptionCard
                key={`${i}-${option}`}
                number={i + 1}
                text={option}
                onUse={() => polishOption(option)}
              />
            ))}
            {/* Asks again for each new set of options. */}
            <HelpfulPrompt key={result.options.join("\n")} tool="bullet_rewriter" />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function OptionCard({
  number,
  text,
  onUse,
}: {
  number: number;
  text: string;
  onUse: () => void;
}) {
  const [copied, copy] = useCopy();
  return (
    <View style={styles.card}>
      <View style={styles.after}>
        <Text style={[styles.tag, styles.afterTag]}>OPTION {number}</Text>
        <Text style={styles.afterText} selectable>
          {text}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={onUse}
          accessibilityRole="button"
          accessibilityLabel={`Rewrite option ${number} again`}
          style={({ pressed }) => [
            styles.smallButton,
            styles.grow,
            pressed && styles.pressed,
          ]}
        >
          <CornerLeftUp size={16} color={colors.text} strokeWidth={1.8} />
          <Text style={styles.smallButtonText}>Polish this one</Text>
        </Pressable>
        <Pressable
          onPress={() => void copy(text)}
          accessibilityRole="button"
          accessibilityLabel={copied ? "Copied" : `Copy option ${number}`}
          style={({ pressed }) => [
            styles.smallButton,
            styles.grow,
            pressed && styles.pressed,
          ]}
        >
          {copied ? (
            <Check size={16} color={colors.green} strokeWidth={2.2} />
          ) : (
            <Copy size={16} color={colors.text} strokeWidth={1.8} />
          )}
          <Text style={styles.smallButtonText}>
            {copied ? "Copied" : "Copy"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingTop: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: space.section,
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.5 },
  intro: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },

  textarea: {
    minHeight: 96,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    padding: space.xxl,
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 20,
  },
  underBox: { flexDirection: "row", justifyContent: "space-between" },
  hint: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  examples: { gap: space.md },
  example: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: space.xxl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  exampleText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },

  submit: { gap: space.lg },
  mainButton: {
    height: 54,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  mainButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xl,
    color: colors.onAccent,
  },
  caption: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
    textAlign: "center",
  },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },

  results: { gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.xl,
  },
  tag: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    letterSpacing: 0.8,
  },
  beforeTag: { color: colors.muted },
  beforeText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.muted,
  },
  after: {
    gap: space.sm,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: space.xl,
  },
  afterTag: { color: colors.green },
  afterText: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 20,
    color: colors.white,
  },
  actions: { flexDirection: "row", gap: space.md },
  grow: { flex: 1 },
  smallButton: {
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  smallButtonText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
});
