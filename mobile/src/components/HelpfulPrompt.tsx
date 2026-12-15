// "Was this helpful? 👍 👎" under a tool's fresh result. Sends only the tool's name and
// the thumb. Give it a `key` that changes with the result, so a new result asks again.
import { ThumbsDown, ThumbsUp } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import { sendHelpful, type FeedbackTool } from "@/lib/feedback";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

type State = "ask" | "sending" | "thanks" | "error";

export default function HelpfulPrompt({ tool }: { tool: FeedbackTool }) {
  const [state, setState] = useState<State>("ask");
  const [error, setError] = useState("");
  const [choice, setChoice] = useState<boolean | null>(null);

  async function send(helpful: boolean) {
    if (state === "sending" || state === "thanks") return;
    setChoice(helpful);
    setState("sending");
    try {
      await sendHelpful(tool, helpful);
      setState("thanks");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  if (state === "thanks") {
    return (
      <View style={styles.box} accessibilityLiveRegion="polite">
        <Text style={styles.thanks}>Thanks for the feedback!</Text>
      </View>
    );
  }

  const busy = state === "sending";
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Text style={styles.question}>Was this helpful?</Text>
        <Thumb
          label="Yes, this was helpful"
          up
          busy={busy && choice === true}
          disabled={busy}
          onPress={() => void send(true)}
        />
        <Thumb
          label="No, this was not helpful"
          up={false}
          busy={busy && choice === false}
          disabled={busy}
          onPress={() => void send(false)}
        />
      </View>
      {state === "error" && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

function Thumb({
  label,
  up,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  up: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const Icon = up ? ThumbsUp : ThumbsDown;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      hitSlop={6}
      style={({ pressed }) => [styles.thumb, pressed && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.accentText} />
      ) : (
        <Icon size={18} color={colors.accentText} strokeWidth={1.9} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  question: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.base,
    color: colors.label,
  },
  thumb: {
    width: 40,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.75 },
  thanks: {
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.base,
    color: colors.greenText,
    textAlign: "center",
  },
  error: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.red },
});
