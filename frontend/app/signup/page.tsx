import { SignupForm } from "@/components/AuthForms";

export default function SignupPage() {
  return (
    <main className="page auth-page">
      <header className="hero">
        <span className="badge">Sign up</span>
        <h1>Create your account</h1>
        <p>
          Sign up with Google or your email. An account is optional: every tool also works without
          one.
        </p>
      </header>
      <SignupForm />
    </main>
  );
}
