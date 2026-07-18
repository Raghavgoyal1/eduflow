const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: string;
}

export interface PlannerDay {
  day: number;
  tasks: string[];
  resources: string[];
}

export interface TutorResult {
  agent: "tutor";
  lesson: string;
}

export interface QuizResult {
  agent: "quiz";
  questions: QuizQuestion[];
}

export interface NotesResult {
  agent: "notes";
  summary: string;
}

export interface PlannerResult {
  agent: "planner";
  goal?: string;
  days?: PlannerDay[];
  milestones?: string[];
}

export type AgentResult =
  | TutorResult
  | QuizResult
  | NotesResult
  | PlannerResult
  | { agent: string; [key: string]: unknown };

export interface QueryResponse {
  results: AgentResult[];
}

/**
 * Sends a student query to the FastAPI backend, which forwards it to the
 * n8n EduFlow Router and returns the merged agent output.
 */
export async function sendStudentQuery(
  query: string,
  studentId?: string
): Promise<QueryResponse> {
  const res = await fetch(`${BACKEND_URL}/api/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, student_id: studentId }),
  });

  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }

  return res.json();
}

/** Basic reachability check against the backend's /health endpoint. */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${BACKEND_URL}/health`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}
