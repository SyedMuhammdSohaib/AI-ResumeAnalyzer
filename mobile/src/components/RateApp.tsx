// "Rate the app" form in Profile: 1-5 stars, an optional comment and Submit.
// The backend allows one rating per person per day (guests: per network address hash).
import { Star } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/Typography";
import { MAX_FEEDBACK_COMMENT, sendRating } from "@/lib/feedback";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

const STAR_LABELS = ["Very bad", "Bad", "Okay", "Good", "Excellent"];

export default function RateApp() {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!rating || sending) return;
    setSending(true);
    setError("");
    try {
      await sendRating(rating, comment);
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <View style={styles.box} accessibilityLiveRegion="polite">
        <Text style={styles.thanks}>Thank you for rating the app!</Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {STAR_LABELS.map((label, i) => {
          const value = i + 1;
          const on = value <= rating;
          return (
            <Pressable
              key={label}
              onPress={() => setRating(value)}
              accessibilityRole="radio"
              accessibilityLabel={`${value} ${value === 1 ? "star" : "stars"}, ${label}`}
              accessibilityState={{ checked: rating === value }}
              hitSlop={4}
              style={({ pressed }) => [styles.star, pressed && styles.pressed]}
            >
              <Star
                size={30}
                color={on ? colors.amber : colors.muted}
                fill={on ? colors.amber : "transparent"}
                strokeWidth={1.6}
              />
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.starLabel}>
        {rating ? STAR_LABELS[rating - 1] : "Tap a star to rate"}
      </Text>

      <TextInput
        style={styles.comment}
        multiline
        value={comment}
        onChangeText={(text) => setComment(text.slice(0, MAX_FEEDBACK_COMMENT))}
        maxLength={MAX_FEEDBACK_COMMENT}
        placeholder="Anything we should improve? (optional)"
        placeholderTextColor={colors.placeholder}
        textAlignVertical="top"
        accessibilityLabel="Comment (optional)"
      />
      <View style={styles.footer}>
        <Text style={styles.hint}>Please don't include personal details.</Text>
        <Text style={styles.hint}>
          {comment.length}/{MAX_FEEDBACK_COMMENT}
        </Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        onPress={() => void submit()}
        disabled={!rating || sending}
        accessibilityRole="button"
        accessibilityState={{ disabled: !rating || sending, busy: sending }}
        style={({ pressed }) => [
          styles.submit,
          (!rating || sending) && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {sending ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={styles.submitText}>Submit</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md, paddingHorizontal: space.xxl, paddingBottom: space.xl },
  stars: { flexDirection: "row", justifyContent: "center", gap: space.sm },
  star: { padding: space.xs },
  starLabel: {
    textAlign: "center",
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  comment: {
    minHeight: 90,
    padding: space.xl,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSunken,
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    color: colors.text,
  },
  footer: { flexDirection: "row", justifyContent: "space-between", gap: space.md },
  hint: { fontFamily: fonts.body, fontSize: fontSize.xs, color: colors.menuLabel },
  error: { fontFamily: fonts.body, fontSize: fontSize.md, color: colors.red },
  submit: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.lg, color: colors.onAccent },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  thanks: {
    textAlign: "center",
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.base,
    color: colors.greenText,
  },
});
