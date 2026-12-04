import InterviewQuestions from "@/components/InterviewQuestions";

export default function InterviewQuestionsPage() {
  return (
    <main className="page">
      <header className="hero">
        <span className="badge">Interview Questions</span>
        <h1>Interview questions</h1>
        <p>
          Get the questions you are most likely to be asked for your target role, with why they ask,
          a sample answer built from your own resume, and a tip for each. Choose how many you want.
        </p>
      </header>
      <InterviewQuestions />
    </main>
  );
}
