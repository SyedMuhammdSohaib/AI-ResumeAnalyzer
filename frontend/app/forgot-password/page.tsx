import { ForgotPasswordForm } from "@/components/AuthForms";

export default function ForgotPasswordPage() {
  return (
    <main className="page auth-page">
      <header className="hero">
        <span className="badge">Password</span>
        <h1>Forgot your password?</h1>
        <p>Enter your email and we will send you a link to set a new password.</p>
      </header>
      <ForgotPasswordForm />
    </main>
  );
}
