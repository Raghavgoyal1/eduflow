"use client";

import { useState } from "react";
import {
  sendStudentQuery,
  AgentResult,
  TutorResult,
  QuizResult,
  NotesResult,
  PlannerResult,
} from "../lib/api";
import styles from "./page.module.css";

const EXAMPLES = [
  "Explain recursion and quiz me",
  "Teach me Python and create a quiz",
  "Summarize: photosynthesis converts light energy into chemical energy",
  "Build me a 30-day plan to become an AI Engineer",
];

function badgeClass(agent: string) {
  switch (agent) {
    case "tutor":
      return styles.badgeTutor;
    case "quiz":
      return styles.badgeQuiz;
    case "notes":
      return styles.badgeNotes;
    case "planner":
      return styles.badgePlanner;
    default:
      return styles.badgeTutor;
  }
}

function AgentCard({ result }: { result: AgentResult }) {
  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={`${styles.badge} ${badgeClass(result.agent)}`}>
          {result.agent}
        </span>
      </div>
      {renderBody(result)}
    </div>
  );
}

function renderBody(result: AgentResult) {
  switch (result.agent) {
    case "tutor": {
      const r = result as TutorResult;
      return <p className={styles.cardBody}>{r.lesson}</p>;
    }
    case "quiz": {
      const r = result as QuizResult;
      return (
        <ol className={styles.cardBody} style={{ paddingLeft: 18, margin: 0 }}>
          {(r.questions || []).map((q, i) => (
            <li key={i} style={{ marginBottom: 12 }}>
              <strong>{q.question}</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {(q.options || []).map((opt, j) => (
                  <li key={j}>{opt}</li>
                ))}
              </ul>
              <div style={{ marginTop: 4, color: "var(--text-dim)" }}>
                Answer: {q.answer}
              </div>
            </li>
          ))}
        </ol>
      );
    }
    case "notes": {
      const r = result as NotesResult;
      return <p className={styles.cardBody}>{r.summary}</p>;
    }
    case "planner": {
      const r = result as PlannerResult;
      return (
        <div className={styles.cardBody}>
          {r.goal && (
            <p>
              <strong>Goal:</strong> {r.goal}
            </p>
          )}
          {(r.days || []).map((d) => (
            <div key={d.day} style={{ marginBottom: 10 }}>
              <strong>Day {d.day}</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {(d.tasks || []).map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
          {r.milestones && r.milestones.length > 0 && (
            <>
              <strong>Milestones</strong>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {r.milestones.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      );
    }
    default:
      return (
        <pre className={styles.cardBody}>{JSON.stringify(result, null, 2)}</pre>
      );
  }
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AgentResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function runQuery(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    setHasSearched(true);
    try {
      const res = await sendStudentQuery(q);
      setResults(res.results || []);
    } catch (err) {
      setError(
        (err as Error).message ||
          "Something went wrong talking to the backend. Is it running on the configured NEXT_PUBLIC_BACKEND_URL?"
      );
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await runQuery(query);
  }

  return (
    <main className={styles.main}>
      <div className={styles.header}>
        <h1 className={styles.title}>EduFlow</h1>
        <p className={styles.subtitle}>
          Ask anything — the Tutor, Quiz, Notes, and Planner agents will jump
          in as needed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          className={styles.input}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g. Teach me Python and create a quiz"
        />
        <button className={styles.button} type="submit" disabled={loading}>
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>

      <div className={styles.examples}>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            className={styles.exampleChip}
            onClick={() => {
              setQuery(ex);
              runQuery(ex);
            }}
          >
            {ex}
          </button>
        ))}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {!loading && !error && hasSearched && results.length === 0 && (
        <p className={styles.empty}>No agent responded to that query.</p>
      )}

      {results.length > 0 && (
        <div className={styles.results}>
          {results.map((r, idx) => (
            <AgentCard key={idx} result={r} />
          ))}
        </div>
      )}
    </main>
  );
}
