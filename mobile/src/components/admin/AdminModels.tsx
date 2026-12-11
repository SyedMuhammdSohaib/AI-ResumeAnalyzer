// Admin "AI models" tab: order the models, turn them on/off, check that they answer.
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Typography";
import {
  checkModels,
  getModels,
  saveModels,
  type ModelCheck,
  type ModelEntry,
} from "@/lib/admin";
import { colors, fonts, fontSize, space } from "@/lib/theme";

import { admin, providerName } from "./adminStyles";

/** Order and on/off as one string, to tell whether there is anything to save. */
const signature = (models: ModelEntry[]) =>
  models.map((m) => `${m.id}:${m.enabled ? 1 : 0}`).join("|");

export default function AdminModels({
  token,
  reloadKey,
}: {
  token: string;
  reloadKey: number;
}) {
  const [models, setModels] = useState<ModelEntry[] | null>(null);
  const [saved, setSaved] = useState("");
  const [checks, setChecks] = useState<Record<string, ModelCheck>>({});
  const [busy, setBusy] = useState<"check" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setNotice(null);
    getModels(token).then(
      (settings) => {
        if (cancelled) return;
        setModels(settings.models);
        setSaved(signature(settings.models));
      },
      (err: Error) => !cancelled && setError(err.message),
    );
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  if (models === null) {
    return error ? (
      <Text style={admin.error}>{error}</Text>
    ) : (
      <ActivityIndicator color={colors.accent} style={styles.loading} />
    );
  }

  const dirty = signature(models) !== saved;

  function move(index: number, by: -1 | 1) {
    const next = index + by;
    if (!models || next < 0 || next >= models.length) return;
    const list = models.slice();
    [list[index], list[next]] = [list[next], list[index]];
    setModels(list);
    setNotice(null);
  }

  function toggle(index: number) {
    if (!models) return;
    setModels(
      models.map((m, i) => (i === index ? { ...m, enabled: !m.enabled } : m)),
    );
    setNotice(null);
  }

  async function check() {
    setBusy("check");
    setError(null);
    setNotice(null);
    try {
      const results = await checkModels(token);
      setChecks(Object.fromEntries(results.map((r) => [r.id, r])));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!models) return;
    if (models.every((m) => !m.enabled)) {
      setError("Keep at least one model turned on.");
      return;
    }
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const settings = await saveModels(
        token,
        models.map((m) => m.id),
        models.filter((m) => !m.enabled).map((m) => m.id),
      );
      setModels(settings.models);
      setSaved(signature(settings.models));
      setNotice("Saved. New requests use this order.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={admin.section}>
      <Text style={admin.intro}>
        The app tries models top to bottom. If one fails or hits its limit, the
        next one answers.
      </Text>

      {models.map((model, i) => (
        <View key={model.id} style={[admin.rowCard, styles.modelRow]}>
          <View style={styles.arrows}>
            <ArrowButton
              label={`Move ${providerName(model.provider)} up`}
              disabled={i === 0}
              onPress={() => move(i, -1)}
            >
              <ChevronUp size={16} color={colors.muted} strokeWidth={2.2} />
            </ArrowButton>
            <ArrowButton
              label={`Move ${providerName(model.provider)} down`}
              disabled={i === models.length - 1}
              onPress={() => move(i, 1)}
            >
              <ChevronDown size={16} color={colors.muted} strokeWidth={2.2} />
            </ArrowButton>
          </View>

          <View style={styles.modelText}>
            <Text style={styles.modelName} numberOfLines={1}>
              {i + 1}. {providerName(model.provider)}
            </Text>
            <Text style={admin.muted} numberOfLines={1}>
              {model.model}
            </Text>
            <Status model={model} check={checks[model.id]} />
          </View>

          <Pressable
            onPress={() => toggle(i)}
            accessibilityRole="switch"
            accessibilityLabel={`${providerName(model.provider)} ${model.model}`}
            accessibilityState={{ checked: model.enabled }}
            hitSlop={6}
            style={[
              styles.track,
              model.enabled ? styles.trackOn : styles.trackOff,
            ]}
          >
            <View style={styles.knob} />
          </Pressable>
        </View>
      ))}

      {error && <Text style={admin.error}>{error}</Text>}
      {notice && <Text style={styles.notice}>{notice}</Text>}

      <View style={[admin.buttonRow, styles.buttons]}>
        <Pressable
          onPress={check}
          disabled={busy !== null}
          accessibilityRole="button"
          style={({ pressed }) => [
            admin.outlineButton,
            (pressed || busy === "check") && admin.pressed,
          ]}
        >
          <Text style={admin.outlineButtonText}>
            {busy === "check" ? "Checking…" : "Check usage"}
          </Text>
        </Pressable>
        <Pressable
          onPress={save}
          disabled={!dirty || busy !== null}
          accessibilityRole="button"
          accessibilityState={{ disabled: !dirty || busy !== null }}
          style={({ pressed }) => [
            admin.mainButton,
            (!dirty || busy === "save") && admin.disabled,
            pressed && admin.pressed,
          ]}
        >
          <Text style={admin.mainButtonText}>
            {busy === "save" ? "Saving…" : "Save order"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function ArrowButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.arrow,
        disabled && styles.arrowDisabled,
        pressed && admin.pressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

/** One line under the model: off, not checked yet, or the result of "Check usage". */
function Status({ model, check }: { model: ModelEntry; check?: ModelCheck }) {
  if (!model.enabled)
    return <Text style={[styles.status, styles.statusOff]}>Turned off</Text>;
  if (!check)
    return (
      <Text style={[styles.status, styles.statusIdle]}>
        On · not checked yet
      </Text>
    );

  if (check.status === "ok") {
    const usage = check.usage
      ? ` · ${check.usage.requests_remaining}/${check.usage.requests_limit} requests left`
      : "";
    return (
      <Text style={[styles.status, styles.statusOk]} numberOfLines={2}>
        OK · {check.seconds.toFixed(1)}s{usage}
      </Text>
    );
  }
  return (
    <Text
      style={[
        styles.status,
        check.status === "limited" ? styles.statusLimited : styles.statusError,
      ]}
      numberOfLines={3}
    >
      {check.status === "limited" ? "Limit reached" : "Error"}
      {check.message ? ` · ${check.message}` : ""}
    </Text>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: space.section },
  modelRow: { flexDirection: "row", alignItems: "center", gap: space.xl },
  arrows: { gap: space.xxs },
  arrow: {
    width: 32,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowDisabled: { opacity: 0.3 },
  modelText: { flex: 1, gap: 3 },
  modelName: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  status: { fontFamily: fonts.body, fontSize: fontSize.sm },
  statusOff: { color: colors.menuLabel },
  statusIdle: { color: colors.muted },
  statusOk: { color: colors.green },
  statusLimited: { color: colors.amberText },
  statusError: { color: colors.red },

  track: {
    width: 52,
    height: 32,
    borderRadius: 16,
    padding: 3,
    flexDirection: "row",
  },
  trackOn: { backgroundColor: colors.accent, justifyContent: "flex-end" },
  trackOff: {
    backgroundColor: colors.borderStrong,
    justifyContent: "flex-start",
  },
  knob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.white,
  },

  notice: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.green,
  },
  buttons: { marginTop: space.xs },
});
