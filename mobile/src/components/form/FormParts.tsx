// Form pieces from mobile/design/Analyze.html: numbered labels, the resume drop zone and
// the job description box. Built to be reused by the other tools as they are restyled.
import { Upload } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/Typography";
import { MAX_FILE_SIZE_MB } from "@/lib/api";
import { useResumePicker } from "@/lib/files";
import { useResume } from "@/lib/resume";
import { colors, fonts, fontSize, radius, space } from "@/lib/theme";

/** "1. Your resume", with an optional grey note such as "(optional)". */
export function FieldLabel({
  children,
  note,
}: {
  children: string;
  note?: string;
}) {
  return (
    <Text style={styles.label}>
      {children}
      {note ? <Text style={styles.labelNote}> {note}</Text> : null}
    </Text>
  );
}

/** Field group: label above, control below. */
export function Field({ children }: { children: React.ReactNode }) {
  return <View style={styles.field}>{children}</View>;
}

/** Dashed box with the current resume and a button to pick another one. */
export function ResumePicker({ disabled = false }: { disabled?: boolean }) {
  const { file } = useResume();
  const { choose, picking, error } = useResumePicker();
  const off = disabled || picking;

  const sizeText =
    file?.size !== undefined
      ? ` · ${Math.max(1, Math.round(file.size / 1024))} KB`
      : "";

  return (
    <>
      <View style={styles.dropzone}>
        <View style={styles.icon}>
          <Upload size={26} color={colors.accent} strokeWidth={1.8} />
        </View>
        <Text style={styles.fileName} numberOfLines={2}>
          {file ? file.name : "No resume yet"}
        </Text>
        <Text style={styles.hint}>
          {file
            ? `PDF or DOCX${sizeText}`
            : `PDF or DOCX · max ${MAX_FILE_SIZE_MB} MB`}
        </Text>
        <Pressable
          onPress={() => void choose()}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off, busy: picking }}
          style={({ pressed }) => [
            styles.chooseButton,
            !file && styles.chooseButtonMain,
            (pressed || off) && styles.pressed,
          ]}
        >
          <Text style={[styles.chooseText, !file && styles.chooseTextMain]}>
            {picking
              ? "Opening…"
              : file
                ? "Choose another file"
                : "Choose file"}
          </Text>
        </Pressable>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </>
  );
}

/** Job description box, shared through the resume context with every tool. */
export function JobDescriptionField({
  disabled = false,
  placeholder = "Paste the job post here to get a match score and missing keywords",
}: {
  disabled?: boolean;
  placeholder?: string;
}) {
  const { jobDescription, setJobDescription } = useResume();
  return (
    <TextInput
      style={styles.textarea}
      multiline
      maxLength={20000}
      placeholder={placeholder}
      placeholderTextColor={colors.placeholder}
      value={jobDescription}
      onChangeText={setJobDescription}
      textAlignVertical="top"
      editable={!disabled}
      accessibilityLabel="Job description"
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  field: { gap: space.lg },
  label: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.md,
    color: colors.label,
  },
  labelNote: { fontFamily: fonts.body, color: colors.muted },

  dropzone: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.dashed,
    borderRadius: radius.xxl,
    backgroundColor: colors.surfaceSunken,
    paddingVertical: 22,
    paddingHorizontal: space.card,
    alignItems: "center",
    gap: space.lg,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  fileName: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
    textAlign: "center",
  },
  hint: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.muted },
  chooseButton: {
    height: 40,
    paddingHorizontal: space.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: "center",
  },
  chooseButtonMain: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chooseText: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.text,
  },
  chooseTextMain: { fontFamily: fonts.bodySemibold, color: colors.white },
  error: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.red },

  textarea: {
    height: 112,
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
});
