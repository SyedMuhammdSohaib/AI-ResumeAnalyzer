import type { Metadata } from "next";

import AdminDashboard from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Admin · AI Resume Analyzer",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main className="page admin-page">
      <header className="hero">
        <span className="badge">Admin</span>
        <h1>Admin dashboard</h1>
        <p>Users, sign-ups and saved results. Only admin accounts can open this page.</p>
      </header>
      <AdminDashboard />
    </main>
  );
}
