// Home, after mobile/design/HomeNew.html. Two states:
// - Returning (at least one analysis saved): score card, quick actions, checklist, tip,
//   job match card, recent analyses.
// - New (no analysis yet): welcome card, quick actions, how it works, tip, job match card.
// The logo sits at the top; History is a tab of its own.
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { AppBrand } from "@/components/AppHeader";
import Checklist from "@/components/home/Checklist";
import {
  JobMatchCard,
  QuickActions,
  RecentAnalyses,
  TipCard,
} from "@/components/home/HomeExtras";
import { HowItWorks, NewUserCard, ScoreCard } from "@/components/home/TopCards";
import { Text } from "@/components/Typography";
import { useAuth } from "@/lib/auth";
import { buildChecklist, loadTicks, saveTicks } from "@/lib/checklist";
import { useResumePicker } from "@/lib/files";
import { loadHistory, type HistoryEntry } from "@/lib/history";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, space } from "@/lib/theme";

type Analysis = Extract<HistoryEntry, { kind: "analysis" }>;

const RECENT_COUNT = 3;

/** First name from the signup form, if the user gave one. */
function firstName(meta: Record<string, unknown> | undefined): string | null {
  const name = meta?.full_name ?? meta?.name;
  return typeof name === "string" && name.trim()
    ? name.trim().split(/\s+/)[0]
    : null;
}

export default function HomeScreen() {
  const { loading: authLoading, user } = useAuth();
  const { file } = useResume();
  const { choose, picking, error } = useResumePicker();
  // Newest first. null until the first load, so Home doesn't flash the "new user" state.
  const [analyses, setAnalyses] = useState<Analysis[] | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const userId = user?.id ?? null;

  // Reload when Home comes into view, so a new analysis shows up right away.
  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;
      let cancelled = false;
      loadHistory(user).then(
        (list) => {
          if (!cancelled)
            setAnalyses(
              list.filter((e): e is Analysis => e.kind === "analysis"),
            );
        },
        // History is an extra on Home; the History screen shows the error itself.
        () => !cancelled && setAnalyses((prev) => prev ?? []),
      );
      return () => {
        cancelled = true;
      };
      // Keyed on the user id: the user object is replaced on every token refresh.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authLoading, userId]),
  );

  const latest = analyses?.[0] ?? null;
  const latestId = latest?.id ?? null;
  const checklist = useMemo(
    () => (latest ? buildChecklist(latest.result) : []),
    [latest],
  );

  // Ticks belong to one analysis: a new scan starts with an empty checklist.
  useEffect(() => {
    setTicked([]);
    if (!latestId) return;
    let cancelled = false;
    loadTicks(latestId).then((ids) => !cancelled && setTicked(ids));
    return () => {
      cancelled = true;
    };
  }, [latestId]);

  function toggleTick(id: string) {
    if (!latestId) return;
    const next = ticked.includes(id)
      ? ticked.filter((x) => x !== id)
      : [...ticked, id];
    setTicked(next);
    void saveTicks(latestId, next);
  }

  async function chooseResume() {
    // Cancelled or failed: stay here (an error shows on the card).
    if (await choose()) router.navigate("/analyze");
  }

  if (analyses === null) {
    return <ActivityIndicator color={colors.accent} style={styles.loading} />;
  }

  const returning = latest !== null;
  const name = firstName(user?.user_metadata);
  const open = checklist.filter((item) => !ticked.includes(item.id)).length;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
      <AppBrand />

      <View style={styles.greetingBlock}>
        <Text style={styles.greeting} numberOfLines={1}>
          {name ? `Assalam-o-Alaikum, ${name}` : "Assalam-o-Alaikum,"}
        </Text>
        <Text style={styles.title} accessibilityRole="header">
          {returning
            ? "You’re close to a great resume."
            : "Let’s build a resume that gets calls."}
        </Text>
      </View>

      {returning ? (
        <ScoreCard
          latest={latest}
          previousScore={analyses[1]?.result.ats_score ?? null}
          checklistTotal={checklist.length}
          checklistOpen={open}
        />
      ) : (
        <NewUserCard
          fileName={file?.name ?? null}
          error={error}
          picking={picking}
          onChoose={() => void chooseResume()}
        />
      )}

      <QuickActions />

      {returning ? (
        <Checklist items={checklist} ticked={ticked} onToggle={toggleTick} />
      ) : (
        <HowItWorks />
      )}

      <TipCard />
      <JobMatchCard />

      {returning && (
        <RecentAnalyses entries={analyses.slice(0, RECENT_COUNT)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 48 },
  page: {
    paddingTop: space.md,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: space.screen,
  },
  greetingBlock: { gap: space.xs },
  greeting: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    color: colors.muted,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: colors.text,
  },
});
