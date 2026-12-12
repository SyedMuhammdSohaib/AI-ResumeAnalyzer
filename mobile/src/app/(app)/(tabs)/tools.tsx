// Tools tab, after mobile/design/Tools.html: the current resume, then the 6 tools in a
// 2-column grid. Each card opens its tool above the tabs, with a back button.
import { router } from "expo-router";
import { FileText } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { TabTitle } from "@/components/AppHeader";
import { Text } from "@/components/Typography";
import { useResumePicker } from "@/lib/files";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, lineHeight, radius, size, space } from "@/lib/theme";
import { TOOLS, type Tool } from "@/lib/tools";

export default function ToolsScreen() {
  const { file } = useResume();
  const { choose, picking, error } = useResumePicker();

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.page}>
      <TabTitle title="Tools" subtitle="Every tool uses your current resume." />

      <View style={styles.resume}>
        <FileText size={20} color={colors.link} strokeWidth={1.8} />
        <Text style={[styles.resumeName, !file && styles.resumeEmpty]} numberOfLines={1}>
          {file ? file.name : "No resume chosen yet"}
        </Text>
        <Pressable
          onPress={() => void choose()}
          disabled={picking}
          accessibilityRole="button"
          accessibilityLabel={file ? "Change resume" : "Choose a resume"}
          accessibilityState={{ disabled: picking, busy: picking }}
          style={({ pressed }) => [styles.change, (pressed || picking) && styles.pressed]}
        >
          <Text style={styles.changeText}>{file ? "Change" : "Choose"}</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.grid}>
        {TOOLS.map((tool, i) => (
          <ToolCard key={tool.href} tool={tool} startHere={i === 0} />
        ))}
      </View>
    </ScrollView>
  );
}

function ToolCard({ tool, startHere }: { tool: Tool; startHere: boolean }) {
  const Icon = tool.icon;
  return (
    <Pressable
      onPress={() => router.push(tool.href)}
      accessibilityRole="button"
      accessibilityLabel={`${tool.title}. ${tool.description}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {startHere && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Start here</Text>
        </View>
      )}
      <View style={[styles.tile, { backgroundColor: tool.tileBg }]}>
        <Icon size={22} color={tool.tileFg} strokeWidth={1.8} />
      </View>
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{tool.title}</Text>
        <Text style={styles.cardBody}>{tool.description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: {
    paddingHorizontal: space.screen,
    paddingTop: space.xl,
    paddingBottom: space.screen,
    gap: space.card,
  },
  pressed: { opacity: 0.75 },

  resume: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
  },
  resumeName: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.base,
    color: colors.text,
  },
  resumeEmpty: { fontFamily: fonts.body, color: colors.muted },
  change: {
    minHeight: 36,
    minWidth: size.touch,
    paddingHorizontal: space.xl,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  changeText: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.text },
  error: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.red },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.xl },
  card: {
    // Two per row: half the row minus half the gap.
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: 148,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    padding: space.xxl + space.xxs,
    gap: space.xl,
  },
  badge: {
    position: "absolute",
    top: space.xl,
    right: space.xl,
    paddingVertical: space.xxs,
    paddingHorizontal: 7,
    borderRadius: 7,
    backgroundColor: colors.greenBadge,
  },
  badgeText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.xxs,
    color: colors.greenText,
  },
  tile: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { gap: space.xs },
  cardTitle: { fontFamily: fonts.bodySemibold, fontSize: fontSize.lg, color: colors.text },
  cardBody: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    lineHeight: 16,
    color: colors.muted,
  },
});
