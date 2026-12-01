import { LoginForm } from "@/components/AuthForms";

export default function LoginPage() {
  return (
    <main className="page auth-page">
      <header className="hero">
        <span className="badge">Log in</span>
        <h1>Welcome back</h1>
        <p>Log in with Google or your email and password.</p>
      </header>
      <LoginForm />
    </main>
  );
}
