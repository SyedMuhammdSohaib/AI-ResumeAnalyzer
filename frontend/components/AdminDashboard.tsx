"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  checkModels,
  deleteUser,
  getOverview,
  getUserHistory,
  setBlocked,
  type AdminHistoryRow,
  type AdminOverview,
  type AdminUser,
  type ModelCheck,
} from "@/lib/admin";
import type { InterviewPrep, ResumeAnalysis, SkillRoadmap } from "@/lib/types";
import { useAuth } from "./AuthContext";
import { InterviewResult } from "./InterviewQuestions";
import { Results } from "./ResumeAnalyzer";
import { RoadmapResult } from "./SkillRoadmap";

const KIND_LABELS: Record<string, string> = {
  analysis: "Analyses",
  roadmap: "Roadmaps",
  interview: "Interviews",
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
      <ModelsCheck token={accessToken!} />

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
            <span className={`kind ${row.kind}`}>{row.kind}</span>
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

function ModelsCheck({ token }: { token: string }) {
  const [rows, setRows] = useState<ModelCheck[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setChecking(true);
    setError(null);
    try {
      setRows(await checkModels(token));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  const working = rows?.filter((r) => r.status === "ok").length ?? 0;

  return (
    <section className="card">
      <div className="admin-users-head">
        <h2>AI models</h2>
        <button type="button" className="secondary" onClick={run} disabled={checking}>
          {checking ? "Checking…" : rows ? "Check again" : "Check models"}
        </button>
      </div>
      <p className="muted model-check-hint">
        Sends a one-word question to every model, in the order the app falls back through them. Each
        check uses a little of that model&rsquo;s free limit.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rows && (
        <>
          <p className="model-check-summary">
            {working} of {rows.length} working
          </p>
          <ol className="model-checks">
            {rows.map((row) => (
              <li key={row.position} className={`model-check is-${row.status}`}>
                <span className="model-check-icon" aria-hidden="true">
                  {STATUS_ICONS[row.status]}
                </span>
                <div className="model-check-info">
                  <strong>
                    {row.position}. {PROVIDER_LABELS[row.provider] ?? row.provider}
                    {row.position === 1 ? " (main)" : ""}
                  </strong>
                  <code>{row.model}</code>
                </div>
                <span className="model-check-message">{row.message}</span>
                <span className="muted model-check-time">{row.seconds}s</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
