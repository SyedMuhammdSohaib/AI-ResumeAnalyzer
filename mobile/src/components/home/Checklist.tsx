// "Resume checklist": fixes from the latest analysis, ticked off by the user.
import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import type { ChecklistItem } from "@/lib/checklist";
import { colors, fonts, fontSize, space } from "@/lib/theme";

import { home } from "./homeStyles";

export default function Checklist({
  items,
  ticked,
  onToggle,
}: {
  items: ChecklistItem[];
  ticked: string[];
  onToggle: (id: string) => void;
}) {
  if (items.length === 0) return null;
  const done = items.filter((item) => ticked.includes(item.id)).length;

  return (
    <View style={home.card}>
      <View style={styles.header}>
        <Text style={home.sectionTitle} accessibilityRole="header">
          Resume checklist
        </Text>
        <Text style={styles.count}>
          {done} of {items.length} done
        </Text>
      </View>
      <View
        style={styles.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: items.length, now: done }}
      >
        <View
          style={[styles.fill, { width: `${(done / items.length) * 100}%` }]}
        />
      </View>

      {items.map((item) => {
        const isDone = ticked.includes(item.id);
        return (
          <Pressable
            key={item.id}
            onPress={() => onToggle(item.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isDone }}
            accessibilityLabel={`${item.text}. ${item.source}`}
            style={({ pressed }) => [styles.row, pressed && home.pressed]}
          >
            <View
              style={[styles.box, isDone ? styles.boxDone : styles.boxOpen]}
            >
              {isDone && (
                <Check size={16} color={colors.onAccent} strokeWidth={2.6} />
              )}
            </View>
            <View style={styles.text}>
              <Text
                style={[styles.label, isDone && styles.labelDone]}
                numberOfLines={3}
              >
                {item.text}
              </Text>
              <Text style={styles.hint}>{item.source}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  count: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    color: colors.link,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.track,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xl,
    minHeight: 44,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOpen: { borderWidth: 2, borderColor: colors.dashed },
  boxDone: { backgroundColor: colors.accent },
  text: { flex: 1, gap: space.xxs },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.base,
    lineHeight: 19,
    color: colors.text,
  },
  labelDone: { color: colors.menuLabel, textDecorationLine: "line-through" },
  hint: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.menuLabel,
  },
});
