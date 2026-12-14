// Admin "Overview" tab: totals, sign-ups chart, results by tool, sign-in methods.
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import type { AdminStats } from "@/lib/admin";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

import { admin, providerName, shortDate } from "./adminStyles";

const CHART_HEIGHT = 96;

// The kinds of result History stores.
const KIND_NAMES: Record<string, string> = {
  analysis: "Resume Analyzer",
  roadmap: "Skill Roadmap",
  interview: "Interview Questions",
  cover_letter: "Cover Letter",
};

const PROVIDER_COLORS = [
  colors.accent,
  colors.amber,
  colors.green,
  colors.accentText,
];

export default function AdminOverview({ stats }: { stats: AdminStats }) {
  return (
    <View style={admin.section}>
      <View style={styles.statRow}>
        <Stat value={stats.total_users} label="Total users" />
        <Stat value={stats.active_7d} label="Active this week" />
        <Stat value={stats.total_results} label="Saved results" />
      </View>
      <Signups days={stats.signups_by_day} />
      <ByTool counts={stats.results_by_kind} />
      <Providers counts={stats.providers} />
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View
      style={styles.stat}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

function Signups({ days }: { days: AdminStats["signups_by_day"] }) {
  if (days.length === 0) return null;
  const max = Math.max(1, ...days.map((d) => d.count));
  const today = days[days.length - 1].count;
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <View style={admin.card}>
      <View style={styles.cardHeader}>
        <Text style={admin.cardTitle}>Sign-ups, last {days.length} days</Text>
        <Text style={admin.muted}>Today: {today}</Text>
      </View>
      <View
        style={styles.chart}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${total} sign-ups in the last ${days.length} days, ${today} today`}
      >
        {days.map((day, i) => (
          <View
            key={day.date}
            style={[
              styles.bar,
              {
                height: Math.max(
                  4,
                  Math.round((day.count / max) * CHART_HEIGHT),
                ),
                backgroundColor:
                  i === days.length - 1 ? colors.accent : colors.chartBar,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.chartLabels}>
        <Text style={styles.chartLabel}>{shortDate(days[0].date)}</Text>
        <Text style={styles.chartLabel}>Today</Text>
      </View>
    </View>
  );
}

function ByTool({ counts }: { counts: Record<string, number> }) {
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <View style={admin.card}>
      <Text style={admin.cardTitle}>Results by tool</Text>
      {rows.length === 0 && (
        <Text style={admin.muted}>No saved results yet.</Text>
      )}
      {rows.map(([kind, n]) => (
        <View key={kind} style={styles.toolRow}>
          <View style={styles.toolText}>
            <Text style={styles.toolName} numberOfLines={1}>
              {KIND_NAMES[kind] ?? kind}
            </Text>
            <Text style={styles.toolCount}>{n}</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round((n / max) * 100)}%` },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

function Providers({ counts }: { counts: Record<string, number> }) {
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((sum, [, n]) => sum + n, 0);
  const percent = (n: number) => Math.round((n / total) * 100);
  return (
    <View style={[admin.card, styles.providersCard]}>
      <Text style={admin.cardTitle}>Sign-in method</Text>
      {total === 0 ? (
        <Text style={admin.muted}>No users yet.</Text>
      ) : (
        <>
          <View style={styles.split}>
            {rows.map(([id, n], i) => (
              <View
                key={id}
                style={{
                  flex: n,
                  backgroundColor: PROVIDER_COLORS[i % PROVIDER_COLORS.length],
                }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {rows.map(([id, n], i) => (
              <View key={id} style={styles.legendItem}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor:
                        PROVIDER_COLORS[i % PROVIDER_COLORS.length],
                    },
                  ]}
                />
                <Text style={styles.legendText}>
                  {providerName(id)} · {percent(n)}%
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: "row", gap: space.lg },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.xs,
  },
  statValue: {
    fontFamily: fonts.heading,
    fontSize: fontSize.h1,
    color: colors.text,
  },
  statLabel: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    lineHeight: 14,
    color: colors.muted,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: space.md,
  },
  chart: {
    height: CHART_HEIGHT,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
  },
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  chartLabels: { flexDirection: "row", justifyContent: "space-between" },
  chartLabel: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    color: colors.menuLabel,
  },

  toolRow: { gap: 5 },
  toolText: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.md,
  },
  toolName: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.label,
  },
  toolCount: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    color: colors.text,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.track,
    overflow: "hidden",
  },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },

  providersCard: { gap: space.lg },
  split: {
    flexDirection: "row",
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 18,
    rowGap: space.xs,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.label,
  },
});
