import { ResetPasswordForm } from "@/components/AuthForms";

export default function ResetPasswordPage() {
  return (
    <main className="page auth-page">
      <header className="hero">
        <span className="badge">Password</span>
        <h1>Set a new password</h1>
        <p>Choose a new password for your account.</p>
      </header>
      <ResetPasswordForm />
    </main>
  );
}
