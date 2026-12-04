import History from "@/components/History";

export default function HistoryPage() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">History</span>
        <h1>Your history</h1>
        <p>
          Every analysis, roadmap and interview prep you run is saved here, so you can see how your
          resume improves over time. Logged out, it stays in this browser; logged in, it is saved to
          your account and shows on every device.
        </p>
      </header>
      <History />
    </main>
  );
}
