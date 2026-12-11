// Feedback language chips, after mobile/design/Analyze.html. Used by every tool.
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import { colors, fonts, fontSize, space } from "@/lib/theme";
import type { Language } from "@web/types";

const LANGUAGES: Language[] = ["English", "Roman Urdu", "Urdu", "Hindi"];

export default function LanguagePicker({
  value,
  onChange,
  disabled = false,
}: {
  value: Language;
  onChange: (language: Language) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {LANGUAGES.map((language) => {
        const selected = language === value;
        return (
          <Pressable
            key={language}
            onPress={() => onChange(language)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {language}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  chip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: "center",
  },
  chipSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  label: { fontFamily: fonts.body, fontSize: fontSize.md, color: colors.label },
  labelSelected: { fontFamily: fonts.bodySemibold, color: colors.white },
});
