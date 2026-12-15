"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  checkModels,
  deleteUser,
  getModels,
  saveModels,
  getOverview,
  getUserHistory,
  setBlocked,
  type AdminHistoryRow,
  type AdminOverview,
  type AdminUser,
  type ModelCheck,
  type ModelEntry,
} from "@/lib/admin";
import { getFeedbackSummary } from "@/lib/feedback";
import {
  FEEDBACK_TOOL_LABELS,
  type FeedbackSummary,
  type InterviewPrep,
  type ResumeAnalysis,
  type SavedCoverLetter,
  type SkillRoadmap,
} from "@/lib/types";
import { useAuth } from "./AuthContext";
import { InterviewResult } from "./InterviewQuestions";
import { Results } from "./ResumeAnalyzer";
import { RoadmapResult } from "./SkillRoadmap";

const KIND_LABELS: Record<string, string> = {
  analysis: "Analyses",
  roadmap: "Roadmaps",
  interview: "Interviews",
  cover_letter: "Cover letters",
};

function formatDate(iso: string | null, withTime = false): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  });
}

export default function AdminDashboard() {
  const { enabled, loading: authLoading, user, accessToken } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      setData(await getOverview(accessToken));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  // Load once the login is known; reload only if a different user logs in.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!authLoading && userId) void load();
    // Keyed on the user id: the token changes on every refresh, the user doesn't.
  }, [authLoading, userId]);

  if (!enabled) {
    return (
      <section className="card">
        <h2>Accounts are not set up</h2>
        <p className="muted">The admin dashboard needs Supabase accounts to be configured.</p>
      </section>
    );
  }
  if (authLoading) {
    return (
      <p className="status">
        <span className="spinner" /> Checking your login…
      </p>
    );
  }
  if (!user) {
    return (
      <section className="card">
        <h2>Admins only</h2>
        <p className="muted">
          <Link href="/login" className="text-link">
            Log in
          </Link>{" "}
          with an admin account to see this page.
        </p>
      </section>
    );
  }
  if (error && !data) {
    return (
      <section className="card">
        <h2>Can&rsquo;t open the dashboard</h2>
        <p className="error" role="alert">
          {error}
        </p>
      </section>
    );
  }
  if (!data) {
    return (
      <p className="status">
        <span className="spinner" /> Loading users…
      </p>
    );
  }

  const q = query.trim().toLowerCase();
  const users = q
    ? data.users.filter((u) => `${u.email ?? ""} ${u.name ?? ""}`.toLowerCase().includes(q))
    : data.users;

  return (
    <div className="admin">
      <div className="admin-toolbar">
        <span className="muted">Updated {formatDate(data.generated_at, true)}</span>
        <button type="button" className="ghost" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <Stats stats={data.stats} />
      <SignupChart days={data.stats.signups_by_day} />
      <ModelsManager token={accessToken!} />
      {/* Remounted by Refresh, so it loads again too. */}
      <FeedbackPanel key={data.generated_at} token={accessToken!} />

      <section className="card">
        <div className="admin-users-head">
          <h2>Users ({data.stats.total_users})</h2>
          <input
            className="select admin-search"
            type="search"
            placeholder="Search by email or name…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search users"
          />
        </div>
        {users.length === 0 ? (
          <p className="muted">No users match &ldquo;{query}&rdquo;.</p>
        ) : (
          <ul className="admin-users">
            {users.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                isSelf={u.id === user.id}
                token={accessToken!}
                onChanged={load}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stats({ stats }: { stats: AdminOverview["stats"] }) {
  const tiles = [
    { label: "Total users", value: stats.total_users, note: `+${stats.new_7d} this week` },
    { label: "New in 30 days", value: stats.new_30d, note: "sign-ups" },
    { label: "Active this week", value: stats.active_7d, note: "logged in" },
    { label: "Saved results", value: stats.total_results, note: "in accounts" },
  ];
  return (
    <>
      <div className="stat-grid">
        {tiles.map((t) => (
          <section className="card stat-tile" key={t.label}>
            <span className="muted stat-label">{t.label}</span>
            <strong className="stat-value">{t.value}</strong>
            <span className="muted stat-note">{t.note}</span>
          </section>
        ))}
      </div>
      <div className="grid-2">
        <section className="card">
          <h2>Sign-in method</h2>
          <Breakdown counts={stats.providers} labels={{ google: "Google", email: "Email" }} />
        </section>
        <section className="card">
          <h2>Results by tool</h2>
          <Breakdown counts={stats.results_by_kind} labels={KIND_LABELS} />
        </section>
      </div>
    </>
  );
}

/** App ratings, recent comments and "Was this helpful?" per tool. */
function FeedbackPanel({ token }: { token: string }) {
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getFeedbackSummary(token).then(
      (s) => !cancelled && setSummary(s),
      (err: Error) => !cancelled && setError(err.message),
    );
    return () => {
      cancelled = true;
    };
    // Not keyed on the token: it changes on every refresh of the login.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <section className="card">
        <h2>Feedback</h2>
        <p className="error" role="alert">
          {error}
        </p>
      </section>
    );
  }
  if (!summary) {
    return (
      <section className="card">
        <h2>Feedback</h2>
        <p className="muted">Loading…</p>
      </section>
    );
  }
  if (!summary.set_up) {
    return (
      <section className="card">
        <h2>Feedback</h2>
        <p className="muted">
          Not set up yet. Run <code>supabase/feedback.sql</code> in the Supabase SQL editor.
        </p>
      </section>
    );
  }

  const maxStars = Math.max(1, ...Object.values(summary.stars));
  return (
    <>
      <div className="grid-2">
        <section className="card">
          <h2>App rating</h2>
          <p>
            <strong className="stat-value">
              {summary.average_rating === null ? "–" : summary.average_rating.toFixed(1)}
            </strong>{" "}
            <span className="muted">
              ★ · {summary.ratings} {summary.ratings === 1 ? "rating" : "ratings"} ·{" "}
              {summary.people} {summary.people === 1 ? "person" : "people"} gave feedback
            </span>
          </p>
          <div className="bars">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = summary.stars[String(n)] ?? 0;
              return (
                <div className="bar-row" key={n}>
                  <span className="bar-label">{n} ★</span>
                  <div className="track">
                    <div className="fill mid" style={{ width: `${(count / maxStars) * 100}%` }} />
                  </div>
                  <span className="bar-value">{count}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card">
          <h2>Was this helpful?</h2>
          <div className="bars">
            {summary.tools.map((t) => {
              const total = t.up + t.down;
              return (
                <div className="bar-row" key={t.tool}>
                  <span className="bar-label">{FEEDBACK_TOOL_LABELS[t.tool] ?? t.tool}</span>
                  <div className="track">
                    <div
                      className="fill good"
                      style={{ width: total ? `${(t.up / total) * 100}%` : "0%" }}
                    />
                  </div>
                  <span className="bar-value">
                    👍 {t.up} · 👎 {t.down}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <section className="card">
        <h2>Recent comments</h2>
        {summary.comments.length === 0 ? (
          <p className="muted">No comments yet.</p>
        ) : (
          <ul className="feedback-comments">
            {summary.comments.map((c, i) => (
              <li key={`${c.created_at}-${i}`}>
                <span className="muted">
                  {"★".repeat(c.rating)} · {formatDate(c.created_at)} ·{" "}
                  {c.platform === "android" ? "Android" : "Website"} ·{" "}
                  {c.account ? "Account" : "Guest"}
                </span>
                <p>{c.comment}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Breakdown({
  counts,
  labels,
}: {
  counts: Record<string, number>;
  labels: Record<string, string>;
}) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (!total) return <p className="muted">Nothing yet.</p>;
  return (
    <div className="bars">
      {entries.map(([key, n]) => (
        <div className="bar-row" key={key}>
          <span className="bar-label">{labels[key] ?? key}</span>
          <div className="track">
            <div className="fill good" style={{ width: `${(n / total) * 100}%` }} />
          </div>
          <span className="bar-value">{n}</span>
        </div>
      ))}
    </div>
  );
}

function SignupChart({ days }: { days: { date: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const label = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return (
    <section className="card">
      <h2>Sign-ups, last 30 days</h2>
      <p className="muted trend-caption">{total} new users</p>
      <div
        className="signup-chart"
        role="img"
        aria-label={`Sign-ups per day: ${days.map((d) => `${d.date} ${d.count}`).join(", ")}`}
      >
        {days.map((d) => (
          <div className="signup-col" key={d.date} title={`${label(d.date)}: ${d.count}`}>
            <div
              className={`signup-bar${d.count ? "" : " empty"}`}
              style={{ height: `${d.count ? Math.max((d.count / max) * 100, 6) : 2}%` }}
            />
          </div>
        ))}
      </div>
      <div className="signup-axis muted">
        <span>{label(days[0].date)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

function UserRow({
  user,
  isSelf,
  token,
  onChanged,
}: {
  user: AdminUser;
  isSelf: boolean;
  token: string;
  onChanged: () => Promise<void>;
}) {
  const [history, setHistory] = useState<AdminHistoryRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = user.email ?? user.id;

  async function toggleHistory() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (history) return;
    try {
      setHistory(await getUserHistory(token, user.id));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function act(run: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await run();
      await onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function toggleBlock() {
    const verb = user.blocked ? "Unblock" : "Block";
    const effect = user.blocked
      ? "They will be able to log in again."
      : "They won't be able to log in.";
    if (window.confirm(`${verb} ${label}? ${effect}`)) {
      void act(() => setBlocked(token, user.id, !user.blocked));
    }
  }

  function remove() {
    const question =
      `Delete ${label}? This removes their account and all their saved history. ` +
      "This cannot be undone.";
    if (window.confirm(question)) void act(() => deleteUser(token, user.id));
  }

  return (
    <li className="admin-user">
      <div className="admin-user-row">
        <span className="avatar" aria-hidden="true">
          {(user.name || user.email || "?").charAt(0).toUpperCase()}
        </span>
        <div className="admin-user-info">
          <strong>
            {user.name || user.email}
            {isSelf && <span className="pill">You</span>}
            {user.blocked && <span className="pill danger">Blocked</span>}
            {!user.confirmed && <span className="pill warn">Unconfirmed</span>}
          </strong>
          <span className="muted">
            {user.email} · {user.provider === "google" ? "Google" : "Email"}
          </span>
        </div>
        <dl className="admin-user-meta">
          <div>
            <dt>Joined</dt>
            <dd>{formatDate(user.created_at)}</dd>
          </div>
          <div>
            <dt>Last login</dt>
            <dd>{formatDate(user.last_sign_in_at)}</dd>
          </div>
          <div>
            <dt>Results</dt>
            <dd>{user.results}</dd>
          </div>
        </dl>
        <div className="actions">
          <button type="button" className="ghost" onClick={toggleHistory} aria-expanded={open}>
            {open ? "Hide history" : "History"}
          </button>
          {!isSelf && (
            <>
              <button type="button" className="ghost" onClick={toggleBlock} disabled={busy}>
                {user.blocked ? "Unblock" : "Block"}
              </button>
              <button type="button" className="ghost danger" onClick={remove} disabled={busy}>
                Delete
              </button>
            </>
          )}
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {open && <UserHistory rows={history} />}
    </li>
  );
}

function UserHistory({ rows }: { rows: AdminHistoryRow[] | null }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (!rows) {
    return (
      <p className="status">
        <span className="spinner" /> Loading history…
      </p>
    );
  }
  if (!rows.length) return <p className="muted admin-history-empty">No saved results.</p>;
  return (
    <ul className="admin-history">
      {rows.map((row) => (
        <li key={row.id}>
          <div className="admin-history-row">
            <span className={`kind ${row.kind}`}>{row.kind.replace("_", " ")}</span>
            <span className="file-name">{row.file_name}</span>
            <span className="muted">{formatDate(row.created_at, true)}</span>
            <button
              type="button"
              className="ghost"
              onClick={() => setOpenId(openId === row.id ? null : row.id)}
            >
              {openId === row.id ? "Hide" : "View"}
            </button>
          </div>
          {openId === row.id && row.kind === "analysis" && (
            <Results data={row.result as ResumeAnalysis} />
          )}
          {openId === row.id && row.kind === "roadmap" && (
            <RoadmapResult data={row.result as SkillRoadmap} />
          )}
          {openId === row.id && row.kind === "interview" && (
            <InterviewResult data={row.result as InterviewPrep} />
          )}
          {openId === row.id && row.kind === "cover_letter" && (
            <div className="saved-letter">
              <p className="letter">{(row.result as SavedCoverLetter).cover_letter}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

const PROVIDER_LABELS: Record<string, string> = {
  groq: "Groq",
  gemini: "Gemini",
  openrouter: "OpenRouter",
};

const STATUS_ICONS: Record<ModelCheck["status"], string> = {
  ok: "✅",
  limited: "⚠️",
  error: "❌",
};

// When the main model has used this share of today's requests, suggest switching.
const SWITCH_WARNING_PERCENT = 80;

function usedPercent(check: ModelCheck | undefined): number | null {
  const u = check?.usage;
  if (!u || !u.requests_limit) return null;
  return Math.round(((u.requests_limit - u.requests_remaining) / u.requests_limit) * 100);
}

function ModelsManager({ token }: { token: string }) {
  const [rows, setRows] = useState<ModelEntry[] | null>(null);
  const [saved, setSaved] = useState<ModelEntry[] | null>(null);
  const [customized, setCustomized] = useState(false);
  const [checks, setChecks] = useState<Record<string, ModelCheck> | null>(null);
  const [busy, setBusy] = useState<"check" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    getModels(token).then(
      (data) => {
        setRows(data.models);
        setSaved(data.models);
        setCustomized(data.customized);
      },
      (err: Error) => setError(err.message),
    );
    // Loaded once; the token changes on every refresh.
  }, []);

  if (!rows) {
    return (
      <section className="card">
        <h2>AI models</h2>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          <p className="status">
            <span className="spinner" /> Loading models…
          </p>
        )}
      </section>
    );
  }

  const dirty = JSON.stringify(rows) !== JSON.stringify(saved);
  const mainId = rows.find((r) => r.enabled)?.id;
  const mainUsed = mainId ? usedPercent(checks?.[mainId]) : null;

  function move(index: number, to: number) {
    setRows((prev) => {
      if (!prev || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      const [row] = next.splice(index, 1);
      next.splice(to, 0, row);
      return next;
    });
    setNotice(null);
  }

  function toggle(id: string) {
    setRows((prev) => prev?.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)) ?? null);
    setNotice(null);
  }

  async function save(reset = false) {
    if (!rows) return;
    setBusy("save");
    setError(null);
    try {
      const data = reset
        ? await saveModels(token, [], [])
        : await saveModels(
            token,
            rows.map((r) => r.id),
            rows.filter((r) => !r.enabled).map((r) => r.id),
          );
      setRows(data.models);
      setSaved(data.models);
      setCustomized(data.customized && !reset);
      setNotice(
        reset
          ? "Back to the default order from the server settings."
          : "Saved. All servers use the new order within about 30 seconds.",
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function check() {
    setBusy("check");
    setError(null);
    try {
      const results = await checkModels(token);
      setChecks(Object.fromEntries(results.map((r) => [r.id, r])));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const enabledCount = rows.filter((r) => r.enabled).length;

  return (
    <section className="card">
      <div className="admin-users-head">
        <h2>AI models</h2>
        <div className="actions">
          <button type="button" className="secondary" onClick={check} disabled={busy !== null}>
            {busy === "check" ? "Checking…" : "Check usage"}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => save()}
            disabled={!dirty || busy !== null}
          >
            {busy === "save" ? "Saving…" : "Save order"}
          </button>
        </div>
      </div>
      <p className="muted model-check-hint">
        The app tries these from top to bottom and moves on when one is rate limited. Move a model
        up to make it the main one, or turn it off. No redeploy needed. &ldquo;Check usage&rdquo;
        sends a one-word question to each model, which uses a little of its free limit.
      </p>
      {mainUsed !== null && mainUsed >= SWITCH_WARNING_PERCENT && (
        <p className="model-warning" role="status">
          The main model has used {mainUsed}% of today&rsquo;s requests. Consider moving another
          working model to the top.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="model-notice">{notice}</p>}
      {dirty && <p className="model-notice">You have unsaved changes.</p>}

      <ol className="model-checks">
        {rows.map((row, index) => {
          const result = checks?.[row.id];
          const used = usedPercent(result);
          const isMain = row.id === mainId;
          return (
            <li
              key={row.id}
              className={`model-check${result ? ` is-${result.status}` : ""}${row.enabled ? "" : " is-off"}`}
            >
              <span className="model-check-icon" aria-hidden="true">
                {result ? STATUS_ICONS[result.status] : "•"}
              </span>
              <div className="model-check-info">
                <strong>
                  {index + 1}. {PROVIDER_LABELS[row.provider] ?? row.provider}
                  {isMain && <span className="pill">Main</span>}
                  {!row.enabled && <span className="pill warn">Off</span>}
                </strong>
                <code>{row.model}</code>
              </div>
              <div className="model-check-detail">
                {result && <span className="model-check-message">{result.message}</span>}
                {result?.usage && used !== null && (
                  <div className="model-usage">
                    <div className="track">
                      <div
                        className={`fill${used >= SWITCH_WARNING_PERCENT ? " low" : used >= 50 ? " mid" : " good"}`}
                        style={{ width: `${used}%` }}
                      />
                    </div>
                    <span className="muted">
                      {used}% of today&rsquo;s {result.usage.requests_limit.toLocaleString()}{" "}
                      requests used · resets in {result.usage.requests_reset || "—"}
                    </span>
                  </div>
                )}
                {result && !result.usage && result.status !== "error" && (
                  <span className="muted model-usage-none">
                    {PROVIDER_LABELS[row.provider] ?? row.provider} doesn&rsquo;t report usage.
                  </span>
                )}
              </div>
              <div className="actions model-controls">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => move(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`Move ${row.model} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => move(index, index + 1)}
                  disabled={index === rows.length - 1}
                  aria-label={`Move ${row.model} down`}
                >
                  ↓
                </button>
                {!isMain && row.enabled && (
                  <button type="button" className="ghost" onClick={() => move(index, 0)}>
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  className="ghost"
                  onClick={() => toggle(row.id)}
                  disabled={row.enabled && enabledCount === 1}
                  aria-pressed={row.enabled}
                >
                  {row.enabled ? "Turn off" : "Turn on"}
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {customized && !dirty && (
        <button type="button" className="ghost" onClick={() => save(true)} disabled={busy !== null}>
          Reset to default order
        </button>
      )}
    </section>
  );
}
