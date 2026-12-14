// History tab, after mobile/design/History.html: filter chips, then one row per saved
// result (score or IQ/RM badge, title, kind and date); tap a row to open the full result.
// Logged in: kept in the account (same as the website). Otherwise: on this device.
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  ChartNoAxesColumnIncreasing,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  History as HistoryIcon,
  MessageCircle,
  Search,
  Trash2,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";

import AnalysisResults from "@/components/AnalysisResults";
import { useCopy } from "@/components/improve/ImproveParts";
import InterviewResult from "@/components/InterviewResult";
import RoadmapResult from "@/components/RoadmapResult";
import { TabTitle } from "@/components/AppHeader";
import { Text } from "@/components/Typography";
import { useAuth } from "@/lib/auth";
import { confirmAction } from "@/lib/confirm";
import {
  clearHistory,
  loadHistory,
  loadLocalHistory,
  moveLocalHistoryToAccount,
  removeHistory,
  usesAccount,
  type HistoryEntry,
} from "@/lib/history";
import { colors, fonts, fontSize, radius, size, space } from "@/lib/theme";
import type { Tool } from "@/lib/tools";

type Kind = HistoryEntry["kind"];
type Filter = "all" | Kind;
type Analysis = Extract<HistoryEntry, { kind: "analysis" }>;

// One filter per kind the app saves.
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "analysis", label: "Analysis" },
  { value: "cover_letter", label: "Cover letter" },
  { value: "interview", label: "Interview" },
  { value: "roadmap", label: "Roadmap" },
];

const EMPTY_FILTER: Record<Kind, string> = {
  analysis: "No analyses saved yet.",
  roadmap: "No skill roadmaps saved yet.",
  interview: "No interview questions saved yet.",
  cover_letter: "No cover letters saved yet.",
};

const KIND_LABELS: Record<Kind, string> = {
  analysis: "Analysis",
  roadmap: "Roadmap",
  interview: "Interview",
  cover_letter: "Cover letter",
};

/** Badge colors from Home: 80+ green, 70+ blue, otherwise amber. */
function scoreBadge(score: number) {
  if (score >= 80)
    return { color: colors.greenText, backgroundColor: colors.greenBadge };
  if (score >= 70)
    return { color: colors.accentText, backgroundColor: colors.accentSoft };
  return { color: colors.amberText, backgroundColor: colors.amberSoft };
}

/** "Today", "Yesterday", "9 Dec", or "9 Dec 2025" for an earlier year. */
function when(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export default function HistoryScreen() {
  const { loading: authLoading, user } = useAuth();
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const [moving, setMoving] = useState(false);
  const inAccount = usesAccount(user);
  const userId = user?.id ?? null;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const rowY = useRef(new Map<string, number>());
  // Set when Home asks for one entry; scrolled to once its row has been laid out.
  const scrollTarget = useRef<string | null>(null);

  // Home's "Recent analyses" opens one entry here with ?open=<id>.
  const { open } = useLocalSearchParams<{ open?: string }>();
  useEffect(() => {
    if (!open) return;
    setFilter("all");
    setOpenId(open);
    const y = rowY.current.get(open);
    if (y === undefined) {
      // Not on screen yet: onRowLayout scrolls once the row appears.
      scrollTarget.current = open;
    } else {
      // The History tab stays mounted, so the row may already be laid out.
      setTimeout(
        () =>
          scrollRef.current?.scrollTo({
            y: Math.max(0, y - space.md),
            animated: true,
          }),
        50,
      );
    }
  }, [open]);

  // Reload whenever the screen comes into view (so new results show up) and when the
  // login changes. Keyed on the user id: the user object is replaced on every token refresh.
  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;
      let cancelled = false;
      setError(null);
      loadHistory(user).then(
        (list) => !cancelled && setEntries(list),
        (err: Error) => {
          if (cancelled) return;
          setError(`Could not load your account history. ${err.message}`);
          setEntries((prev) => prev ?? []);
        },
      );
      if (usesAccount(user)) {
        loadLocalHistory().then(
          (list) => !cancelled && setLocalCount(list.length),
        );
      } else {
        setLocalCount(0);
      }
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [authLoading, userId]),
  );

  function onRowLayout(id: string, y: number) {
    rowY.current.set(id, y);
    if (scrollTarget.current === id) {
      scrollTarget.current = null;
      scrollRef.current?.scrollTo({
        y: Math.max(0, y - space.md),
        animated: true,
      });
    }
  }

  async function remove(entry: HistoryEntry) {
    const ok = await confirmAction(
      "Delete this result?",
      `${KIND_LABELS[entry.kind]} of ${entry.fileName} will be deleted${inAccount ? " from your account" : ""}.`,
      "Delete",
    );
    if (!ok) return;
    setError(null);
    try {
      await removeHistory(user, entry.id);
      setEntries((prev) => prev?.filter((e) => e.id !== entry.id) ?? null);
    } catch (err) {
      setError(`Could not delete it. ${(err as Error).message}`);
    }
  }

  async function clearAll() {
    const message = inAccount
      ? "Delete all saved results from your account? This removes them on every device."
      : "Delete all saved results from this device?";
    if (!(await confirmAction("Clear history?", message, "Delete all"))) return;
    setError(null);
    try {
      await clearHistory(user);
      setEntries([]);
    } catch (err) {
      setError(`Could not delete your history. ${(err as Error).message}`);
    }
  }

  async function moveToAccount() {
    if (!user || moving) return;
    setMoving(true);
    setError(null);
    try {
      await moveLocalHistoryToAccount(user);
      setLocalCount(0);
      setEntries(await loadHistory(user));
    } catch (err) {
      setError(`Could not move your history. ${(err as Error).message}`);
    } finally {
      setMoving(false);
    }
  }

  if (authLoading || entries === null) {
    return <ActivityIndicator color={colors.accent} style={styles.loading} />;
  }

  // Oldest first, so each score can be compared with the one before it.
  const analyses = entries
    .filter((e): e is Analysis => e.kind === "analysis")
    .reverse();
  const previousScore = new Map<string, number>();
  analyses.forEach((entry, i) => {
    if (i > 0) previousScore.set(entry.id, analyses[i - 1].result.ats_score);
  });
  const visible =
    filter === "all" ? entries : entries.filter((e) => e.kind === filter);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.flex}
      contentContainerStyle={styles.page}
    >
      <TabTitle
        title="History"
        subtitle={
          inAccount
            ? "Saved to your account, on web and phone."
            : "Saved on this phone only. Log in to keep it in your account."
        }
      />

      {localCount > 0 && (
        <View style={styles.card}>
          <Text style={styles.body}>
            You have {localCount} {localCount === 1 ? "result" : "results"}{" "}
            saved on this device from before you logged in.
          </Text>
          <Pressable
            onPress={moveToAccount}
            disabled={moving}
            accessibilityRole="button"
            accessibilityState={{ disabled: moving, busy: moving }}
            style={({ pressed }) => [
              styles.mainButton,
              (pressed || moving) && styles.pressed,
            ]}
          >
            {moving && <ActivityIndicator color={colors.onAccent} />}
            <Text style={styles.mainButtonText}>
              {moving ? "Moving…" : "Move to my account"}
            </Text>
          </Pressable>
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {entries.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <View style={styles.filters} accessibilityRole="radiogroup">
            {FILTERS.map((f) => {
              const active = filter === f.value;
              return (
                <Pressable
                  key={f.value}
                  onPress={() => setFilter(f.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.filter,
                    active && styles.filterActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.listHeader}>
            <Text style={styles.small}>Newest first</Text>
            <Pressable
              onPress={clearAll}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.clear}>Clear all</Text>
            </Pressable>
          </View>

          {visible.length === 0 && filter !== "all" && (
            <Text style={[styles.small, styles.center, styles.emptyFilter]}>
              {EMPTY_FILTER[filter]}
            </Text>
          )}

          {visible.map((entry) => (
            <View
              key={entry.id}
              onLayout={(e) => onRowLayout(entry.id, e.nativeEvent.layout.y)}
            >
              <EntryRow
                entry={entry}
                previous={previousScore.get(entry.id)}
                open={openId === entry.id}
                onToggle={() =>
                  setOpenId(openId === entry.id ? null : entry.id)
                }
                onDelete={() => void remove(entry)}
              />
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function EntryRow({
  entry,
  previous,
  open,
  onToggle,
  onDelete,
}: {
  entry: HistoryEntry;
  previous?: number;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  // Badge: the ATS score for an analysis, "RM" for a roadmap, "IQ" for interview
  // questions, "CL" for a cover letter.
  let mark: string;
  let badgeColors: { color: string; backgroundColor: string };
  let title: string;
  if (entry.kind === "analysis") {
    mark = String(entry.result.ats_score);
    badgeColors = scoreBadge(entry.result.ats_score);
    const match = entry.result.job_match?.match_percentage;
    title =
      match !== undefined
        ? `${entry.fileName}, ${match}% job match`
        : entry.fileName;
  } else if (entry.kind === "roadmap") {
    mark = "RM";
    badgeColors = { color: colors.purpleText, backgroundColor: colors.purpleSoft };
    title = `${entry.result.target_role} roadmap`;
  } else if (entry.kind === "interview") {
    mark = "IQ";
    badgeColors = { color: colors.greenText, backgroundColor: colors.greenBadge };
    title = `${entry.result.target_role} questions`;
  } else {
    mark = "CL";
    badgeColors = { color: colors.amberText, backgroundColor: colors.amberSoft };
    title = entry.result.job ? `Cover letter, ${entry.result.job}` : `Cover letter, ${entry.fileName}`;
  }
  const meta = `${KIND_LABELS[entry.kind]} · ${when(entry.createdAt)}`;

  return (
    <View style={[styles.entry, open && styles.entryOpen]}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}. ${meta}${entry.kind === "analysis" ? `. ATS score ${mark}` : ""}`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={[styles.badge, { backgroundColor: badgeColors.backgroundColor }]}>
          <Text style={[styles.badgeText, { color: badgeColors.color }]}>{mark}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.rowMeta}>
            <Text style={styles.meta} numberOfLines={1}>
              {meta}
            </Text>
            {entry.kind === "analysis" && previous !== undefined && (
              <Delta value={entry.result.ats_score - previous} />
            )}
          </View>
        </View>
        {open ? (
          <ChevronDown size={18} color={colors.muted} strokeWidth={2} />
        ) : (
          <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
        )}
      </Pressable>

      {open && (
        <View style={styles.details}>
          {entry.kind === "analysis" && <AnalysisResults data={entry.result} />}
          {entry.kind === "roadmap" && <RoadmapResult data={entry.result} />}
          {entry.kind === "interview" && (
            <InterviewResult data={entry.result} />
          )}
          {entry.kind === "cover_letter" && (
            <SavedLetter letter={entry.result.cover_letter} />
          )}
          <Pressable
            onPress={onDelete}
            accessibilityRole="button"
            accessibilityLabel={`Delete this ${KIND_LABELS[entry.kind].toLowerCase()}`}
            style={({ pressed }) => [
              styles.deleteButton,
              pressed && styles.pressed,
            ]}
          >
            <Trash2 size={16} color={colors.logout} strokeWidth={1.9} />
            <Text style={styles.deleteText}>Delete</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** A saved cover letter: the text and a Copy button. */
function SavedLetter({ letter }: { letter: string }) {
  const [copied, copy] = useCopy();
  return (
    <View style={styles.letterCard}>
      <Text style={styles.letterText} selectable>
        {letter}
      </Text>
      <Pressable
        onPress={() => void copy(letter)}
        accessibilityRole="button"
        accessibilityLabel={copied ? "Copied" : "Copy letter"}
        style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
      >
        {copied ? (
          <Check size={16} color={colors.green} strokeWidth={2} />
        ) : (
          <Copy size={16} color={colors.text} strokeWidth={1.9} />
        )}
        <Text style={styles.copyText}>{copied ? "Copied" : "Copy letter"}</Text>
      </Pressable>
    </View>
  );
}

function Delta({ value }: { value: number }) {
  const style =
    value > 0
      ? { color: colors.greenText, backgroundColor: colors.greenBadge }
      : value < 0
        ? { color: colors.logout, backgroundColor: colors.blockedBg }
        : { color: colors.muted, backgroundColor: colors.surfaceSunken };
  return (
    <Text style={[styles.delta, style]}>
      {value === 0 ? "±0" : value > 0 ? `+${value}` : `${value}`}
    </Text>
  );
}

const EMPTY_LINKS: {
  label: string;
  href: Tool["href"];
  icon: typeof Search;
}[] = [
  { label: "Analyze resume", href: "/analyze", icon: Search },
  {
    label: "Skill roadmap",
    href: "/skill-roadmap",
    icon: ChartNoAxesColumnIncreasing,
  },
  {
    label: "Interview questions",
    href: "/interview-questions",
    icon: MessageCircle,
  },
];

function EmptyState() {
  return (
    <View style={[styles.card, styles.empty]}>
      <View style={styles.emptyIcon}>
        <HistoryIcon size={26} color={colors.accent} strokeWidth={1.8} />
      </View>
      <Text style={styles.emptyTitle}>No history yet</Text>
      <Text style={[styles.small, styles.center]}>
        Results from the Analyzer, Cover Letter, Skill Roadmap and Interview Questions are
        saved here automatically, so you can see how your resume improves over
        time.
      </Text>
      <View style={styles.emptyLinks}>
        {EMPTY_LINKS.map(({ label, href, icon: Icon }) => (
          <Pressable
            key={href}
            onPress={() => router.navigate(href)}
            accessibilityRole="link"
            style={({ pressed }) => [
              styles.emptyLink,
              pressed && styles.pressed,
            ]}
          >
            <Icon size={18} color={colors.accent} strokeWidth={1.9} />
            <Text style={styles.emptyLinkText}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 48 },
  page: {
    paddingTop: space.xl,
    paddingHorizontal: space.screen,
    paddingBottom: 28,
    gap: 16,
  },
  pressed: { opacity: 0.75 },
  center: { textAlign: "center" },
  small: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 17,
    color: colors.muted,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 19,
    color: colors.label,
  },
  error: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    lineHeight: 18,
    color: colors.red,
  },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: 16,
    gap: space.xl,
  },
  mainButton: {
    height: size.homeButton,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  mainButtonText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.onAccent,
  },


  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
    marginTop: space.xs,
  },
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
  emptyFilter: { paddingVertical: space.section },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: space.xs,
  },
  clear: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.logout,
  },

  entry: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
  },
  entryOpen: { borderColor: colors.borderStrong },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
  },
  badge: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: fonts.heading, fontSize: fontSize.lg },
  rowText: { flex: 1, gap: space.xxs },
  rowTitle: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.text,
  },
  rowMeta: { flexDirection: "row", alignItems: "center", gap: space.md },
  meta: {
    flexShrink: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.muted,
  },
  delta: {
    paddingVertical: 2,
    paddingHorizontal: space.sm,
    borderRadius: 6,
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xs,
    overflow: "hidden",
  },
  details: {
    gap: space.xxl,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
    paddingTop: space.xs,
    borderTopWidth: 1,
    borderTopColor: colors.navBorder,
  },
  letterCard: {
    gap: space.xl,
    padding: space.xxl,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunken,
  },
  letterText: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 21,
    color: colors.label,
  },
  copyButton: {
    height: size.touch,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  copyText: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: colors.text },
  deleteButton: {
    height: 44,
    marginHorizontal: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  deleteText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    color: colors.logout,
  },

  empty: { alignItems: "center", paddingVertical: space.section },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  emptyLinks: { alignSelf: "stretch", gap: space.md, marginTop: space.xs },
  emptyLink: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
  },
  emptyLinkText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
});
