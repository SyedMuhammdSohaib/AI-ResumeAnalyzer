"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { authErrorMessage, siteUrl, supabase } from "@/lib/supabase";
import { displayName, useAuth } from "./AuthContext";

const MIN_PASSWORD_LENGTH = 8;

function NotConfigured() {
  return (
    <section className="card auth-card">
      <h2>Accounts are not set up yet</h2>
      <p className="muted">
        Login is not available on this site yet. All tools still work without an account.
      </p>
      <Link href="/" className="primary auth-link-button">
        Go to home
      </Link>
    </section>
  );
}

function AlreadyLoggedIn() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <section className="card auth-card">
      <h2>You are logged in</h2>
      <p className="muted">
        Signed in as <strong>{displayName(user)}</strong>
        {user.email && displayName(user) !== user.email ? ` (${user.email})` : ""}.
      </p>
      <div className="actions">
        <Link href="/" className="primary auth-link-button">
          Go to home
        </Link>
        <button type="button" className="secondary" onClick={signOut}>
          Log out
        </button>
      </div>
    </section>
  );
}

function GoogleButton({ label }: { label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn() {
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: siteUrl("/auth/callback") },
    });
    // On success the browser leaves for Google, so only errors land here.
    if (error) {
      setError(authErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="google-button" onClick={signIn} disabled={busy}>
        <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
          />
          <path
            fill="#FBBC05"
            d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.8-6.1z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.5-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"
          />
        </svg>
        {busy ? "Opening Google…" : label}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="divider">
        <span>or</span>
      </div>
    </>
  );
}

/** Shared states: not configured, still checking the session, or already logged in. */
function useGate(): React.ReactNode | null {
  const { enabled, loading, user } = useAuth();
  if (!enabled) return <NotConfigured />;
  if (loading)
    return (
      <p className="status">
        <span className="spinner" /> Checking your session…
      </p>
    );
  if (user) return <AlreadyLoggedIn />;
  return null;
}

export function SignupForm() {
  const gate = useGate();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <section className="card auth-card">
        <h2>Check your email</h2>
        <p className="muted">
          We sent a confirmation link to <strong>{sentTo}</strong>. Click it to finish creating your
          account, then log in.
        </p>
        <Link href="/login" className="primary auth-link-button">
          Go to log in
        </Link>
      </section>
    );
  }
  if (gate) return gate;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: siteUrl("/auth/callback"),
      },
    });
    setBusy(false);
    if (error) {
      setError(authErrorMessage(error));
    } else if (data.session) {
      router.replace("/"); // email confirmation is turned off in Supabase
    } else {
      setSentTo(email.trim());
    }
  }

  return (
    <section className="card auth-card">
      <GoogleButton label="Sign up with Google" />
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="name">
          Full name
        </label>
        <input
          id="name"
          className="select"
          autoComplete="name"
          required
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="select"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label className="field-label" htmlFor="password">
          Password <span className="muted">(at least {MIN_PASSWORD_LENGTH} characters)</span>
        </label>
        <input
          id="password"
          type="password"
          className="select"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Creating your account…" : "Create account"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="muted auth-switch">
        By signing up you agree to our{" "}
        <Link href="/privacy" className="text-link">
          Privacy Policy
        </Link>
        .
        <br />
        Already have an account?{" "}
        <Link href="/login" className="text-link">
          Log in
        </Link>
      </p>
    </section>
  );
}

export function LoginForm() {
  const gate = useGate();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (gate) return gate;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(authErrorMessage(error));
    else router.replace("/");
  }

  return (
    <section className="card auth-card">
      <GoogleButton label="Continue with Google" />
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="select"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="label-row">
          <label className="field-label" htmlFor="password">
            Password
          </label>
          <Link href="/forgot-password" className="text-link small">
            Forgot password?
          </Link>
        </div>
        <input
          id="password"
          type="password"
          className="select"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="muted auth-switch">
        New here?{" "}
        <Link href="/signup" className="text-link">
          Create an account
        </Link>
      </p>
    </section>
  );
}

export function ForgotPasswordForm() {
  const { enabled } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!enabled) return <NotConfigured />;
  if (sent) {
    return (
      <section className="card auth-card">
        <h2>Check your email</h2>
        <p className="muted">
          If an account exists for <strong>{email.trim()}</strong>, we sent a link to reset the
          password.
        </p>
        <Link href="/login" className="text-link">
          Back to log in
        </Link>
      </section>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: siteUrl("/reset-password"),
    });
    setBusy(false);
    if (error) setError(authErrorMessage(error));
    else setSent(true);
  }

  return (
    <section className="card auth-card">
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="select"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="muted auth-switch">
        Remembered it?{" "}
        <Link href="/login" className="text-link">
          Log in
        </Link>
      </p>
    </section>
  );
}

export function ResetPasswordForm() {
  const { enabled, loading, user } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!enabled) return <NotConfigured />;
  if (loading)
    return (
      <p className="status">
        <span className="spinner" /> Checking your link…
      </p>
    );
  if (!user) {
    return (
      <section className="card auth-card">
        <h2>Link expired</h2>
        <p className="muted">This reset link is invalid or has expired. Request a new one.</p>
        <Link href="/forgot-password" className="primary auth-link-button">
          Send a new link
        </Link>
      </section>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(authErrorMessage(error));
    else router.replace("/");
  }

  return (
    <section className="card auth-card">
      <form onSubmit={submit}>
        <label className="field-label" htmlFor="password">
          New password <span className="muted">(at least {MIN_PASSWORD_LENGTH} characters)</span>
        </label>
        <input
          id="password"
          type="password"
          className="select"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}

/** Landing page for Google and email-confirmation links. */
export function AuthCallback() {
  const { enabled, loading, user } = useAuth();
  const router = useRouter();
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    setLinkError(params.get("error_description") || hash.get("error_description"));
  }, []);

  // Supabase exchanges the code in the URL for a session when it starts up.
  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  if (!enabled) return <NotConfigured />;
  if (linkError || (!loading && !user)) {
    return (
      <section className="card auth-card">
        <h2>Could not log you in</h2>
        <p className="muted">{linkError || "The link is invalid or has expired."}</p>
        <Link href="/login" className="primary auth-link-button">
          Back to log in
        </Link>
      </section>
    );
  }
  return (
    <p className="status">
      <span className="spinner" /> Logging you in…
    </p>
  );
}
