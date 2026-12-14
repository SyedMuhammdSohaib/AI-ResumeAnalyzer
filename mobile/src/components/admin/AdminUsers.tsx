// Admin "Users" tab: search, each user's saved results, block/unblock, delete.
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import AnalysisResults from "@/components/AnalysisResults";
import InterviewResult from "@/components/InterviewResult";
import RoadmapResult from "@/components/RoadmapResult";
import { Text, TextInput } from "@/components/Typography";
import {
  deleteUser,
  getUserHistory,
  setBlocked,
  type AdminHistoryRow,
  type AdminUser,
} from "@/lib/admin";
import { confirmAction } from "@/lib/confirm";
import {
  colors,
  fonts,
  fontSize,
  radius,
  scoreColor,
  space,
} from "@/lib/theme";
import type {
  InterviewPrep,
  ResumeAnalysis,
  SavedCoverLetter,
  SkillRoadmap,
} from "@web/types";

import { admin, providerName, relativeDay, shortDate } from "./adminStyles";

const KIND_LABELS: Record<AdminHistoryRow["kind"], string> = {
  analysis: "Analysis",
  roadmap: "Roadmap",
  interview: "Interview",
  cover_letter: "Cover letter",
};

type Props = {
  users: AdminUser[];
  token: string;
  /** The admin's own id: the backend refuses to block or delete it, so no buttons. */
  myId: string | null;
  onUpdate: (id: string, change: Partial<AdminUser>) => void;
  onDelete: (id: string) => void;
};

export default function AdminUsers({
  users,
  token,
  myId,
  onUpdate,
  onDelete,
}: Props) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = q
    ? users.filter(
        (u) =>
          u.email?.toLowerCase().includes(q) ||
          u.name?.toLowerCase().includes(q),
      )
    : users;

  return (
    <View style={admin.section}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name or email"
        placeholderTextColor={colors.placeholder}
        accessibilityLabel="Search users"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.search}
      />
      <Text style={admin.muted}>
        {q
          ? `${visible.length} of ${users.length} users`
          : `${users.length} users, newest first`}
      </Text>
      {visible.map((user) => (
        <UserCard
          key={user.id}
          user={user}
          token={token}
          isMe={user.id === myId}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      ))}
    </View>
  );
}

function userMeta(user: AdminUser): string {
  const provider = providerName(user.provider);
  if (!user.confirmed) return `${provider} · unconfirmed`;
  const parts = [provider, `joined ${shortDate(user.created_at)}`];
  if (user.last_sign_in_at)
    parts.push(`last login ${relativeDay(user.last_sign_in_at)}`);
  return parts.join(" · ");
}

function UserCard({
  user,
  token,
  isMe,
  onUpdate,
  onDelete,
}: {
  user: AdminUser;
  token: string;
  isMe: boolean;
  onUpdate: Props["onUpdate"];
  onDelete: Props["onDelete"];
}) {
  const [busy, setBusy] = useState<"block" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<AdminHistoryRow[] | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const label = user.email ?? user.name ?? "No email";

  async function toggleHistory() {
    const opening = !historyOpen;
    setHistoryOpen(opening);
    if (!opening || history !== null) return;
    setHistoryError(null);
    try {
      setHistory(await getUserHistory(token, user.id));
    } catch (err) {
      setHistoryError((err as Error).message);
    }
  }

  async function toggleBlock() {
    const blocked = !user.blocked;
    if (
      blocked &&
      !(await confirmAction(
        "Block this user?",
        `${label} won't be able to log in until you unblock them.`,
        "Block",
      ))
    ) {
      return;
    }
    setBusy("block");
    setError(null);
    try {
      await setBlocked(token, user.id, blocked);
      onUpdate(user.id, { blocked });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const ok = await confirmAction(
      "Delete this account?",
      `${label} and all their saved results will be deleted. This can't be undone.`,
      "Delete",
    );
    if (!ok) return;
    setBusy("delete");
    setError(null);
    try {
      await deleteUser(token, user.id);
      onDelete(user.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  return (
    <View style={admin.rowCard}>
      <View style={styles.userRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{label.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.userText}>
          <Text style={styles.email} numberOfLines={1}>
            {label}
          </Text>
          <Text style={admin.muted} numberOfLines={2}>
            {userMeta(user)}
          </Text>
        </View>
        {user.blocked && (
          <Text style={[admin.tag, styles.blockedTag]}>Blocked</Text>
        )}
        {isMe && <Text style={[admin.tag, styles.meTag]}>You</Text>}
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={toggleHistory}
          accessibilityRole="button"
          accessibilityState={{ expanded: historyOpen }}
          style={({ pressed }) => [
            admin.smallButton,
            styles.grow,
            pressed && admin.pressed,
          ]}
        >
          <Text style={admin.smallButtonText}>
            {historyOpen ? "Hide history" : `History (${user.results})`}
          </Text>
        </Pressable>
        {!isMe && (
          <Pressable
            onPress={toggleBlock}
            disabled={busy !== null}
            accessibilityRole="button"
            style={({ pressed }) => [
              admin.smallButton,
              styles.blockButton,
              !user.blocked && admin.dangerButton,
              (pressed || busy === "block") && admin.pressed,
            ]}
          >
            {busy === "block" ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <Text
                style={[
                  admin.smallButtonText,
                  styles.semibold,
                  !user.blocked && admin.dangerButtonText,
                ]}
              >
                {user.blocked ? "Unblock" : "Block"}
              </Text>
            )}
          </Pressable>
        )}
      </View>

      {error && <Text style={admin.error}>{error}</Text>}

      {historyOpen && (
        <View style={styles.history}>
          {historyError ? (
            <Text style={admin.error}>{historyError}</Text>
          ) : history === null ? (
            <ActivityIndicator color={colors.accent} />
          ) : history.length === 0 ? (
            <Text style={admin.muted}>No saved results.</Text>
          ) : (
            history.map((row) => <HistoryRow key={row.id} row={row} />)
          )}

          {!isMe && (
            <Pressable
              onPress={remove}
              disabled={busy !== null}
              accessibilityRole="button"
              style={({ pressed }) => [
                admin.smallButton,
                admin.dangerButton,
                (pressed || busy === "delete") && admin.pressed,
              ]}
            >
              <Text style={[admin.smallButtonText, admin.dangerButtonText]}>
                {busy === "delete" ? "Deleting…" : "Delete account"}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function HistoryRow({ row }: { row: AdminHistoryRow }) {
  const [open, setOpen] = useState(false);
  const score =
    row.kind === "analysis"
      ? (row.result as ResumeAnalysis | null)?.ats_score
      : undefined;
  return (
    <View style={styles.historyItem}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.historyRow, pressed && admin.pressed]}
      >
        <View style={styles.userText}>
          <Text style={styles.historyName} numberOfLines={1}>
            {row.file_name}
          </Text>
          <Text style={admin.muted}>
            {KIND_LABELS[row.kind]} · {shortDate(row.created_at)}
          </Text>
        </View>
        {typeof score === "number" && (
          <Text style={[styles.score, { color: scoreColor(score) }]}>
            {score}
          </Text>
        )}
        <Text style={styles.toggle}>{open ? "Hide" : "View"}</Text>
      </Pressable>
      {open && row.kind === "analysis" && (
        <AnalysisResults data={row.result as ResumeAnalysis} />
      )}
      {open && row.kind === "roadmap" && (
        <RoadmapResult data={row.result as SkillRoadmap} />
      )}
      {open && row.kind === "interview" && (
        <InterviewResult data={row.result as InterviewPrep} />
      )}
      {open && row.kind === "cover_letter" && (
        <Text style={styles.letter} selectable>
          {(row.result as SavedCoverLetter | null)?.cover_letter ?? ""}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  letter: {
    fontFamily: fonts.body,
    fontSize: fontSize.base,
    lineHeight: 21,
    color: colors.label,
  },
  search: {
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: fontSize.base,
  },
  userRow: { flexDirection: "row", alignItems: "center", gap: space.xl },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.lg,
    color: colors.accentText,
  },
  userText: { flex: 1, gap: space.xxs },
  email: {
    fontFamily: fonts.bodySemibold,
    fontSize: fontSize.base,
    color: colors.text,
  },
  blockedTag: { backgroundColor: colors.blockedBg, color: colors.logout },
  meTag: { backgroundColor: colors.accentSoft, color: colors.accentText },
  actions: { flexDirection: "row", gap: space.md },
  grow: { flexGrow: 1 },
  blockButton: { width: 96 },
  semibold: { fontFamily: fonts.bodySemibold },

  history: {
    gap: space.lg,
    borderTopWidth: 1,
    borderTopColor: colors.navBorder,
    paddingTop: space.lg,
  },
  historyItem: { gap: space.md },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    minHeight: 40,
  },
  historyName: {
    fontFamily: fonts.bodyMedium,
    fontSize: fontSize.md,
    color: colors.text,
  },
  score: { fontFamily: fonts.heading, fontSize: fontSize.xl },
  toggle: { fontFamily: fonts.body, fontSize: fontSize.md, color: colors.link },
});
