// Admin "Feedback" tab: app ratings, recent comments and "Was this helpful?" per tool.
import { Star } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import {
  FEEDBACK_TOOL_LABELS,
  getFeedbackSummary,
  type FeedbackSummary,
  type FeedbackTool,
} from "@/lib/feedback";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

import { admin, relativeDay } from "./adminStyles";

export default function AdminFeedback({
  token,
  reloadKey,
}: {
  token: string;
  reloadKey: number;
}) {
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    getFeedbackSummary(token).then(
      (data) => !cancelled && setSummary(data),
      (err: Error) => !cancelled && setError(err.message),
    );
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  if (error) return <Text style={admin.error}>{error}</Text>;
  if (!summary)
    return <ActivityIndicator color={colors.accent} style={styles.loading} />;

  if (!summary.set_up) {
    return (
      <View style={admin.card}>
        <Text style={admin.cardTitle}>Feedback is not set up yet</Text>
        <Text style={admin.intro}>
          Run supabase/feedback.sql in the Supabase SQL editor, then refresh.
        </Text>
      </View>
    );
  }

  const maxStars = Math.max(1, ...Object.values(summary.stars));

  return (
    <View style={admin.section}>
      <View style={admin.card}>
        <Text style={admin.cardTitle}>App rating</Text>
        <View style={styles.bigRow}>
          <Text style={styles.big}>
            {summary.average_rating === null
              ? "–"
              : summary.average_rating.toFixed(1)}
          </Text>
          <Star size={22} color={colors.amber} fill={colors.amber} />
        </View>
        <Text style={admin.muted}>
          {summary.ratings} {summary.ratings === 1 ? "rating" : "ratings"} ·{" "}
          {summary.people} {summary.people === 1 ? "person" : "people"} gave
          feedback
        </Text>
        <View style={styles.bars}>
          {[5, 4, 3, 2, 1].map((n) => {
            const count = summary.stars[n] ?? 0;
            return (
              <View key={n} style={styles.barRow}>
                <Text style={styles.barLabel}>{n}★</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${(count / maxStars) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.barCount}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={admin.card}>
        <Text style={admin.cardTitle}>Was this helpful?</Text>
        {summary.tools.map((t) => {
          const total = t.up + t.down;
          return (
            <View key={t.tool} style={styles.toolRow}>
              <Text style={styles.toolName} numberOfLines={1}>
                {FEEDBACK_TOOL_LABELS[t.tool as FeedbackTool] ?? t.tool}
              </Text>
              <Text style={styles.toolCounts}>
                👍 {t.up} · 👎 {t.down}
                {total > 0 ? ` · ${Math.round((t.up / total) * 100)}%` : ""}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={admin.card}>
        <Text style={admin.cardTitle}>Recent comments</Text>
        {summary.comments.length === 0 ? (
          <Text style={admin.muted}>No comments yet.</Text>
        ) : (
          summary.comments.map((c, i) => (
            <View key={`${c.created_at}-${i}`} style={styles.comment}>
              <Text style={styles.commentMeta}>
                {"★".repeat(c.rating)} · {relativeDay(c.created_at)} ·{" "}
                {c.platform === "android" ? "Android" : "Website"} ·{" "}
                {c.account ? "Account" : "Guest"}
              </Text>
              <Text style={styles.commentText}>{c.comment}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: space.section },
  bigRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  big: { fontFamily: fonts.heading, fontSize: 32, color: colors.text },

  bars: { gap: space.sm },
  barRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  barLabel: {
    width: 28,
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  barFill: { height: 8, backgroundColor: colors.amber },
  barCount: {
    width: 32,
    textAlign: "right",
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
  },

  toolRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space.md,
  },
  toolName: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
  toolCounts: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },

  comment: {
    gap: space.xs,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  commentMeta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  commentText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
});
