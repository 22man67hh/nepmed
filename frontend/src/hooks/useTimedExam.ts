import { useEffect, useRef, useState } from "react";
import type { Question, UserProgress } from "../types";

interface TimedAttempt {
  id: string;
  setId: string;
  title: string;
  examType: string;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  correctMarks: number;
  incorrectMarks: number;
  questions: (Omit<Question, "correctOptionIndex" | "explanation"> &
    Partial<Pick<Question, "correctOptionIndex" | "explanation">>)[];
  answers: Record<string, number>;
  result: UserProgress | null;
}

interface ExamResponse {
  attempt?: TimedAttempt;
  saved?: boolean;
  message?: string;
}

const timedAttemptPath = (id: string) => `question-sets/timed-attempts/${id}`;

async function examRequest(path: string, options?: RequestInit, acceptClosed = false): Promise<ExamResponse> {
  const token = localStorage.getItem("nepmed_auth_token");
  if (!token) throw new Error("Sign in to take a timed exam.");

  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      signal: AbortSignal.timeout(10000),
      ...options,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" }
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("The timed exam request took too long. Try again.");
    }
    throw new Error("The timed exam request could not connect. Check your connection and try again.");
  }

  const data = await response.json().catch(() => null) as ExamResponse | null;
  if (data && (response.ok || (acceptClosed && response.status === 409 && data.attempt?.result))) {
    return data;
  }
  if (response.status === 401) {
    throw new Error("Your sign-in has expired. Sign in again to take the exam.");
  }
  if (response.status === 404 || response.status === 405 || (response.ok && !data)) {
    throw new Error(path.endsWith("/timed-attempt")
      ? "The timed exam endpoint or question set could not be found. Reload the set list and try again."
      : "This timed attempt could not be loaded. Reopen the question set to resume.");
  }
  if ([502, 503, 504].includes(response.status)) {
    throw new Error("The exam API is temporarily unreachable. Try again.");
  }
  if (response.status >= 500) {
    throw new Error(`The exam API returned an error (HTTP ${response.status}). Try again.`);
  }
  throw new Error(data?.message || `The timed exam request failed (HTTP ${response.status}).`);
}

export function useTimedExam(attemptId?: string, onOpened?: (id: string) => void) {
  const [attempt, setAttempt] = useState<TimedAttempt>();
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const clock = useRef(0);
  const lastCheck = useRef(-Infinity);

  const applySnapshot = (snapshot: TimedAttempt) => {
    const duration = Math.max(0, Date.parse(snapshot.expiresAt) - Date.parse(snapshot.serverNow));
    clock.current = performance.now() + duration;
    setSecondsRemaining(snapshot.result ? 0 : Math.ceil(duration / 1000));
    setAttempt(snapshot);
  };

  const run = async (action: () => Promise<void>, fallback: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallback);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const load = (id: string) => run(async () => {
    const { attempt: snapshot } = await examRequest(timedAttemptPath(id));
    if (!snapshot) throw new Error("The exam could not be loaded.");
    applySnapshot(snapshot);
  }, "The exam could not be loaded.");

  useEffect(() => {
    if (attemptId && attemptId !== attempt?.id) void load(attemptId);
  }, [attemptId]);

  useEffect(() => {
    if (!attempt || attempt.result) return;
    const id = attempt.id;

    const refreshAtDeadline = () => {
      const now = performance.now();
      const remaining = Math.max(0, Math.ceil((clock.current - now) / 1000));
      setSecondsRemaining(remaining);
      if (remaining === 0 && !inFlight.current && now - lastCheck.current >= 3000) {
        lastCheck.current = now;
        void load(id);
      }
    };

    const timer = window.setInterval(refreshAtDeadline, 250);
    return () => window.clearInterval(timer);
  }, [attempt?.id, attempt?.result]);

  const start = (setId: string, afterAttemptId?: string) => run(async () => {
    const { attempt: snapshot } = await examRequest(`question-sets/${setId}/timed-attempt`, {
      method: "POST",
      body: JSON.stringify(afterAttemptId ? { after_attempt_id: afterAttemptId } : {})
    });
    if (!snapshot) throw new Error("The exam could not be started.");
    applySnapshot(snapshot);
    onOpened?.(snapshot.id);
  }, "The exam could not be started.");

  const save = (questionId: string, option: number) => {
    if (!attempt || attempt.result || secondsRemaining === 0) return;
    return run(async () => {
      const response = await examRequest(`${timedAttemptPath(attempt.id)}/answer`, {
        method: "PUT",
        body: JSON.stringify({ question_id: questionId, selected_option_index: option })
      }, true);

      if (response.attempt) {
        applySnapshot(response.attempt);
      } else if (response.saved) {
        setAttempt({ ...attempt, answers: { ...attempt.answers, [questionId]: option } });
      } else {
        throw new Error("Your answer could not be saved. Select it again.");
      }
    }, "Your answer could not be saved. Select it again.");
  };

  const submit = () => {
    if (!attempt || attempt.result) return;
    return run(async () => {
      const { attempt: snapshot } = await examRequest(`${timedAttemptPath(attempt.id)}/submit`, { method: "POST" });
      if (!snapshot?.result) throw new Error("The exam could not be submitted.");
      applySnapshot(snapshot);
    }, "The exam could not be submitted.");
  };

  return { attempt, error, busy, secondsRemaining, load, start, save, submit };
}
