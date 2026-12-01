import { AuthCallback } from "@/components/AuthForms";

export default function AuthCallbackPage() {
  return (
    <main className="page auth-page">
      <header className="hero">
        <span className="badge">Account</span>
        <h1>Logging you in</h1>
        <p>Please wait while we finish signing you in.</p>
      </header>
      <AuthCallback />
    </main>
  );
}
