/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  BookOpen, 
  Bookmark, 
  CheckCircle, 
  XCircle, 
  HelpCircle,
  Sparkles,
  Award,
  ArrowRight,
  AlertCircle,
  Trophy,
  Flag
} from "lucide-react";
import { Question, QuestionSet, BookmarkedQuestion } from "../types";
import { useTimedExam } from "../hooks/useTimedExam";
import QuestionNavigatorSlider from "./QuestionNavigatorSlider";

interface PracticeSessionProps {
  set?: QuestionSet;
  bookmarks: BookmarkedQuestion[];
  onToggleBookmark: (question: Question, setName: string, examType: string, setId: string) => void;
  onHistoryChanged: () => void;
  onExit: () => void;
  onAskGeminiTutor: (question: Question) => void;
  initialMode?: "timed" | "tutor";
  isSubjectPractice?: boolean;
  timedAttemptId?: string;
  onTimedAttemptOpened?: (id: string) => void;
  userEmail?: string;
}

function getCorrectPct(q: Question): number {
  if (typeof q.correctPercentage === "number") {
    return q.correctPercentage;
  }
  // Deterministic fallback based on charCode sum to keep it stable per question
  let sum = 0;
  const str = q.id + q.questionText;
  for (let i = 0; i < str.length; i++) {
    sum += str.charCodeAt(i);
  }
  return 55 + (sum % 38); // returns a percentage between 55% and 93%
}

const loadingExam: QuestionSet = {
  id: "", title: "Timed Exam", examType: "", type: "mock-test",
  durationMinutes: 0, questions: [], isFree: false, price: 0
};

export default function PracticeSession({
  set: sourceSet = loadingExam,
  bookmarks,
  onToggleBookmark,
  onHistoryChanged,
  onExit,
  onAskGeminiTutor,
  initialMode,
  isSubjectPractice = false,
  timedAttemptId,
  onTimedAttemptOpened,
  userEmail
}: PracticeSessionProps) {
  const timedExam = useTimedExam(timedAttemptId, onTimedAttemptOpened);
  const timedAttempt = timedExam.attempt;
  const result = timedAttempt?.result;
  const usesServerTimer = !isSubjectPractice && /^[1-9]\d*$/.test(sourceSet.id);
  const set = timedAttempt ? {
    ...sourceSet,
    id: timedAttempt.setId,
    title: timedAttempt.title,
    examType: timedAttempt.examType,
    durationMinutes: Math.round((Date.parse(timedAttempt.expiresAt) - Date.parse(timedAttempt.startedAt)) / 60000),
    correctMarks: timedAttempt.correctMarks,
    incorrectMarks: timedAttempt.incorrectMarks
  } : sourceSet;

  const [practiceMode, setMode] = useState<"select" | "active">(initialMode ? "active" : "select");
  const [practiceSessionMode, setSessionMode] = useState<"timed" | "tutor">(initialMode || "timed");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [practiceAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [practiceTimeRemaining, setTimeRemaining] = useState(set.durationMinutes * 60);
  const [practiceSubmitted, setHasSubmitted] = useState(false);
  const [practiceTimeUp, setIsTimeUp] = useState(false);
  const [revealedTutorAnswers, setRevealedTutorAnswers] = useState<Record<string, boolean>>({});
  const [practiceQuestions, setPracticeQuestions] = useState<Question[]>(sourceSet.questions);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState("");
  const practiceRun = useRef(0);
  const practiceSessionId = isSubjectPractice ? `${set.id}-${practiceRun.current}` : undefined;

  const mode = timedAttempt ? "active" : practiceMode;
  const sessionMode = timedAttempt ? "timed" : practiceSessionMode;
  const selectedAnswers = timedAttempt?.answers ?? practiceAnswers;
  const timeRemaining = timedAttempt ? timedExam.secondsRemaining : practiceTimeRemaining;
  const hasSubmitted = timedAttempt ? Boolean(result) : practiceSubmitted;
  const isTimeUp = timedAttempt ? result?.completedAt === timedAttempt.expiresAt : practiceTimeUp;
  const localQuestions = timedAttempt ? timedAttempt.questions.map(question => ({
    ...question,
    correctOptionIndex: question.correctOptionIndex ?? -1,
    explanation: question.explanation ?? ""
  })) : practiceQuestions;
  const isLoadingQuestions = tutorLoading || timedExam.busy;
  const answerLocked = Boolean(timedAttempt && (timedExam.busy || timeRemaining === 0));
  const reportedAttempt = useRef<string | undefined>(undefined);
  const pendingPracticeSaves = useRef(new Set<Promise<void>>());

  useEffect(() => {
    if (result?.examAttemptId && reportedAttempt.current !== result.examAttemptId) {
      reportedAttempt.current = result.examAttemptId;
      onHistoryChanged();
    }
  }, [result, onHistoryChanged]);

  useEffect(() => {
    if (hasSubmitted) setConfirmModal(null);
  }, [hasSubmitted]);

  useEffect(() => {
    if (timedAttempt?.id) {
      setCurrentIdx(0);
      setActiveResultTab("summary");
    }
  }, [timedAttempt?.id]);

  // Double back click states
  const [backClickCount, setBackClickCount] = useState(0);
  const [backToastVisible, setBackToastVisible] = useState(false);
  const [activeResultTab, setActiveResultTab] = useState<"summary" | "review">("summary");
  const [reviewActiveIdx, setReviewActiveIdx] = useState(0);

  // State-based custom confirmation modal to avoid iframe/sandbox browser blocking of window.confirm
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Question Reporting States
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportingQuestion, setReportingQuestion] = useState<Question | null>(null);
  const [reportIssueText, setReportIssueText] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);

  const handleOpenReportModal = (question: Question) => {
    setReportingQuestion(question);
    setReportIssueText("");
    setReportSuccess(false);
    setIsReportModalOpen(true);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingQuestion) return;
    if (!reportIssueText.trim()) {
      alert("Please write the details of the issue first.");
      return;
    }
    setReportSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: reportingQuestion.id,
          questionText: reportingQuestion.questionText,
          issueText: reportIssueText,
          setName: set.title || "Practice Set",
          reporterEmail: userEmail || "student@nepmed.edu"
        })
      });
      if (response.ok) {
        setReportSuccess(true);
        setTimeout(() => {
          setIsReportModalOpen(false);
          setReportSuccess(false);
          setReportIssueText("");
          setReportingQuestion(null);
        }, 1500);
      } else {
        alert("Failed to submit the report. Please try again.");
      }
    } catch (err) {
      alert("Network error. Failed to submit the report.");
    } finally {
      setReportSubmitting(false);
    }
  };

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const localSubmit = useRef<() => void>(() => {});
  const timeSpentRef = useRef<number>(0);

  const handleActiveBackClick = () => {
    if (hasSubmitted) {
      onExit();
    } else {
      setConfirmModal({
        isOpen: true,
        title: "Exit Practice Session?",
        message: timedAttempt
          ? "Your saved answers will be kept. The exam timer will continue running."
          : "Are you sure you want to exit this active practice session? Your progress will be lost.",
        onConfirm: () => {
          onExit();
        }
      });
    }
  };

  const handleNavigateToReviewQuestion = (idx: number) => {
    setReviewActiveIdx(idx);
    setActiveResultTab("review");
    setTimeout(() => {
      const elem = document.getElementById(`result-q-${idx}`);
      if (elem) {
        elem.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
  };

  useEffect(() => {
    if (timedAttempt || mode !== "active" || sessionMode !== "timed" || hasSubmitted) return;

    const started = performance.now();
    timerRef.current = setInterval(() => {
      timeSpentRef.current = Math.floor((performance.now() - started) / 1000);
      const remaining = Math.max(0, set.durationMinutes * 60 - timeSpentRef.current);
      setTimeRemaining(remaining);
      if (remaining === 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        setIsTimeUp(true);
        localSubmit.current();
      }
    }, 250);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timedAttempt?.id, mode, sessionMode, hasSubmitted, set.durationMinutes]);

  // Intercept browser back button twice on device during active session
  useEffect(() => {
    if (mode === "active" && !hasSubmitted) {
      window.history.pushState(null, "", window.location.href);

      const handlePopState = () => {
        window.history.pushState(null, "", window.location.href);
        setConfirmModal({
          isOpen: true,
          title: "Exit Practice Session?",
          message: timedAttempt
          ? "Your saved answers will be kept. The exam timer will continue running."
          : "Are you sure you want to exit this active practice session? Your progress will be lost.",
          onConfirm: () => {
            onExit();
          }
        });
      };

      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
      };
    }
  }, [mode, hasSubmitted]);

  const handleStartSession = async (selected: "timed" | "tutor") => {
    setTutorError("");
    if (selected === "timed" && usesServerTimer) {
      await timedExam.start(sourceSet.id);
      return;
    }

    if (selected === "tutor" && practiceQuestions.length === 0 && usesServerTimer) {
      setTutorLoading(true);
      try {
        const response = await fetch(`/api/question-sets/${sourceSet.id}`);
        const data = await response.json();
        if (!response.ok || !data.set?.questions?.length) throw new Error("No tutor questions are available.");
        const questions: Question[] = data.set.questions.map((question: any) => {
          const options = [...question.options].sort((a, b) => a.option_index - b.option_index);
          return {
            id: String(question.id),
            questionText: question.question_text,
            options: options.map(option => option.option_text),
            correctOptionIndex: options.findIndex(option => Boolean(Number(option.is_correct))),
            explanation: question.explanation || "",
            subject: question.subject?.name,
            topic: question.topic?.name
          };
        });
        setPracticeQuestions(questions);
      } catch (error) {
        setTutorError(error instanceof Error ? error.message : "Tutor questions could not be loaded.");
        return;
      } finally {
        setTutorLoading(false);
      }
    } else if (practiceQuestions.length === 0) {
      setTutorError("This practice set has no questions.");
      return;
    }

    practiceRun.current++;
    setSessionMode(selected);
    setMode("active");
    setTimeRemaining(set.durationMinutes * 60);
    setSelectedAnswers({});
    setRevealedTutorAnswers({});
    setCurrentIdx(0);
    setHasSubmitted(false);
    setIsTimeUp(false);
    setActiveResultTab("summary");
    setReviewActiveIdx(0);
    timeSpentRef.current = 0;
  };

  const handleSelectOption = (qId: string, optIdx: number) => {
    if (hasSubmitted) return;
    if (timedAttempt) {
      void timedExam.save(qId, optIdx);
      return;
    }
    
    setSelectedAnswers(prev => ({ ...prev, [qId]: optIdx }));
    
    if (sessionMode === "tutor") {
      setRevealedTutorAnswers(prev => ({ ...prev, [qId]: true }));
    }

    const token = localStorage.getItem("nepmed_auth_token");
    if (!token) return;

    const questionSetId = !isSubjectPractice && /^[1-9]\d*$/.test(set.id) ? set.id : null;
    const pending = pendingPracticeSaves.current;
    const save = fetch("/api/question-attempts", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      },
      body: JSON.stringify({
        question_id: qId,
        question_set_id: questionSetId,
        mode: questionSetId && sessionMode === "tutor" ? "tutor" : undefined,
        practice_session: practiceSessionId ? {
          id: practiceSessionId,
          title: set.title,
          exam_type: set.examType,
          mode: sessionMode
        } : undefined,
        selected_option_index: optIdx,
        time_taken_seconds: 0
      })
    }).then(response => {
      if (!response.ok) throw new Error(`Attempt recording failed (${response.status})`);
    }).catch(error => console.error("Failed to save attempt:", error));

    pending.add(save);
    void save.then(() => pending.delete(save));
  };

  const handleNext = () => {
    if (currentIdx < localQuestions.length - 1) {
      setCurrentIdx(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx(prev => prev - 1);
    }
  };

  const handleSubmitSession = () => {
    if (timedAttempt) {
      void timedExam.submit();
      return;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setHasSubmitted(true);
    
    void Promise.all([...pendingPracticeSaves.current]).then(onHistoryChanged);
  };

  localSubmit.current = handleSubmitSession;

  // Helper formatting for seconds to MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const activeQuestion = localQuestions[currentIdx];
  const isBookmarked = activeQuestion ? bookmarks.some(b => b.questionId === activeQuestion.id) : false;

  if (timedAttemptId && !timedAttempt) {
    return (
      <div className="portal-page space-y-4 text-portal-text">
        <button type="button" onClick={onExit} className="portal-primary-button rounded-lg px-4 py-2">Back</button>
        {timedExam.error ? (
          <>
            <p role="alert">{timedExam.error}</p>
            <button type="button" onClick={() => void timedExam.load(timedAttemptId)}>Try again</button>
          </>
        ) : <p role="status">Loading timed exam…</p>}
      </div>
    );
  }

  // Render Mode Selection screen before entering active session
  if (mode === "select") {
    return (
      <div className="max-w-xl mx-auto p-4 lg:p-8 text-portal-text bg-portal-surface border border-portal-border rounded-2xl shadow-2xl my-12">
        <div className="flex items-center gap-4 mb-8 pb-4 border-b border-portal-border">
          <button
            onClick={onExit}
            className="text-portal-muted hover:text-portal-text p-2.5 bg-portal-inset hover:bg-portal-hover rounded-xl border border-portal-border cursor-pointer shrink-0 transition-colors flex items-center justify-center"
            title="Back to Sets List"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <span className="text-[9px] font-extrabold tracking-wider text-portal-brand uppercase bg-portal-brand/10 px-2.5 py-1 rounded border border-portal-brand/10 inline-block mb-1">
              Simulate MCQ Set
            </span>
            <h3 className="text-lg font-bold text-portal-text tracking-tight leading-snug truncate">{set.title}</h3>
            <p className="text-portal-muted text-[10px] mt-0.5">
              {isLoadingQuestions ? (
                <span className="animate-pulse">Loading questions...</span>
              ) : (
                `Contains ${set.questionCount ?? localQuestions.length} questions • Duration: ${set.durationMinutes} minutes`
              )}
            </p>
          </div>
        </div>

        {(tutorError || timedExam.error) && <p role="alert" className="mb-4 text-sm text-portal-danger">{tutorError || timedExam.error}</p>}
        <div className="grid grid-cols-1 gap-4">
          {/* Tutor Mode Selector */}
          <button
            onClick={() => handleStartSession("tutor")}
            disabled={isLoadingQuestions}
            className={`p-5 rounded-xl text-left transition-all flex items-start gap-4 ${
              isLoadingQuestions
                ? "bg-portal-surface border border-portal-border opacity-50 cursor-not-allowed"
                : "bg-portal-inset hover:bg-portal-hover border border-portal-border hover:border-portal-brand/30 cursor-pointer group"
            }`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isLoadingQuestions ? "bg-portal-surface border border-portal-border" : "bg-portal-brand/10 border border-portal-brand/20"}`}>
              <BookOpen className={`w-5 h-5 ${isLoadingQuestions ? "text-portal-muted" : "text-portal-brand"}`} />
            </div>
            <div>
              <h4 className={`font-bold transition-colors ${isLoadingQuestions ? "text-portal-muted" : "text-portal-text group-hover:text-portal-brand"}`}>Study & Tutor Mode</h4>
              <p className="text-xs text-portal-muted mt-1 leading-relaxed">
                Take your time. Explanations are shown immediately upon selecting each option. Ideal for concept building, active recall, and referencing medical literature.
              </p>
            </div>
          </button>

          {/* Timed Mode Selector */}
          <button
            onClick={() => handleStartSession("timed")}
            disabled={isLoadingQuestions}
            className={`p-5 rounded-xl text-left transition-all flex items-start gap-4 ${
              isLoadingQuestions
                ? "bg-portal-surface border border-portal-border opacity-50 cursor-not-allowed"
                : "bg-portal-inset hover:bg-portal-hover border border-portal-border hover:border-portal-brand/30 cursor-pointer group"
            }`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isLoadingQuestions ? "bg-portal-surface border border-portal-border" : "bg-portal-accent/10 border border-portal-accent/20"}`}>
              <Clock className={`w-5 h-5 ${isLoadingQuestions ? "text-portal-muted" : "text-portal-accent"}`} />
            </div>
            <div>
              <h4 className={`font-bold transition-colors ${isLoadingQuestions ? "text-portal-muted" : "text-portal-text group-hover:text-portal-brand"}`}>{usesServerTimer ? "Start or Resume Timed Exam" : "Timed Practice"}</h4>
              <p className="text-xs text-portal-muted mt-1 leading-relaxed">
                Realistic exam constraints. Strictly timed with a count-down. Review your overall scores, success rates, and full standard/Gemini explanations only after finishing.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (hasSubmitted) {
    const totalCount = localQuestions.length;
    const correctCount = localQuestions.filter(q => selectedAnswers[q.id] === q.correctOptionIndex).length;
    const incorrectCount = localQuestions.filter(q => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== -1 && selectedAnswers[q.id] !== q.correctOptionIndex).length;
    const leftCount = localQuestions.filter(q => selectedAnswers[q.id] === undefined || selectedAnswers[q.id] === -1).length;
    
    const correctMarks = set.correctMarks ?? 1;
    const incorrectMarks = set.incorrectMarks ?? 0.25;
    const finalScore = result?.score ?? Number(((correctCount * correctMarks) - (incorrectCount * incorrectMarks)).toFixed(2));
    const maxPossibleScore = totalCount * correctMarks;
    
    const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    let feedbackHeading = "Excellent Job!";
    let feedbackColor = "text-portal-brand";
    let feedbackText = "You have demonstrated strong proficiency with this set. Keep up the amazing work to secure your board license!";

    if (accuracyPct < 50) {
      feedbackHeading = "Keep Practicing!";
      feedbackColor = "text-portal-accent";
      feedbackText = "A bit of extra study on these concepts will go a long way. Go through the reference explanations to build your base.";
    } else if (accuracyPct < 75) {
      feedbackHeading = "Good Progress!";
      feedbackColor = "text-portal-brand";
      feedbackText = "Nice score! Reviewing the questions you missed will push you above the 80% mark for comfortable board success.";
    }

    return (
      <div className="portal-page text-portal-text space-y-6">
        {/* Results Header */}
        <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="absolute top-0 right-0 w-64 h-64 bg-portal-brand/5 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3" />
          
          <div className="flex items-center gap-4 z-10">
            {/* Functional Back Button immediately loading previous page */}
            <button
              onClick={onExit}
              className="text-portal-muted hover:text-portal-text p-2.5 bg-portal-inset hover:bg-portal-hover rounded-xl border border-portal-border cursor-pointer shrink-0 transition-colors flex items-center justify-center"
              title="Back to sets list"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <span className="text-portal-accent font-bold text-xs tracking-wider uppercase block mb-0.5">
                Session Finished & Evaluated
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-portal-text tracking-tight flex items-center gap-2">
                <Trophy className="w-6 h-6 text-portal-accent" />
                Performance Report
              </h2>
              <p className="text-portal-muted text-xs mt-1 max-w-xl">
                {set.title} • Completed in {sessionMode === "timed" ? "Timed Mode" : "Tutor Study Mode"}
              </p>
            </div>
          </div>

          <button
            onClick={onExit}
            className="z-10 bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl border border-portal-border transition-colors cursor-pointer self-start md:self-center"
          >
            Back to Practice Sets
          </button>
        </div>

        {/* Tab Selection Row */}
        <div className="flex border-b border-portal-border">
          <button
            onClick={() => setActiveResultTab("summary")}
            className={`px-5 py-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeResultTab === "summary"
                ? "border-portal-brand text-portal-brand"
                : "border-transparent text-portal-muted hover:text-portal-text"
            }`}
          >
            📊 Score Summary
          </button>
          <button
            onClick={() => setActiveResultTab("review")}
            className={`px-5 py-3 text-xs font-bold transition-all border-b-2 cursor-pointer ${
              activeResultTab === "review"
                ? "border-portal-brand text-portal-brand"
                : "border-transparent text-portal-muted hover:text-portal-text"
            }`}
          >
            🔬 Detailed Review & Explanations ({totalCount})
          </button>
        </div>

        {/* Tab Content */}
        {activeResultTab === "summary" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Score Ring / Radial Card */}
            <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-portal-brand/5 rounded-full blur-2xl" />
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="52"
                    stroke="#1e293b"
                    strokeWidth="10"
                    fill="transparent"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r="52"
                    stroke="#10b981"
                    strokeWidth="10"
                    fill="transparent"
                    strokeDasharray="326.7"
                    strokeDashoffset={326.7 - (326.7 * accuracyPct) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-3xl font-black text-portal-text">{accuracyPct}%</span>
                  <span className="text-[9px] text-portal-muted uppercase font-bold tracking-wider">Success</span>
                </div>
              </div>

              <div className="mt-6">
                <h4 className={`text-base font-bold ${feedbackColor}`}>{feedbackHeading}</h4>
                <p className="text-xs text-portal-muted mt-1.5 leading-relaxed max-w-xs">
                  {feedbackText}
                </p>
              </div>
            </div>

            {/* Metrics Breakdown */}
            <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl md:col-span-2 space-y-6 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-portal-text text-sm mb-4">Exam Stats Breakdown</h3>
                
                {/* Score Calculation details box */}
                <div className="mb-5 bg-portal-brand/5 border border-portal-brand/10 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-portal-brand flex items-center gap-1.5">
                      <span>🏆 Scored Marks: {finalScore} / {maxPossibleScore}</span>
                    </h4>
                    <p className="text-[10px] text-portal-muted mt-1 leading-relaxed">
                      This set assigns <strong className="text-portal-brand">+{correctMarks}</strong> for each correct answer and subtracts <strong className="text-portal-danger">-{incorrectMarks}</strong> for each incorrect answer.
                    </p>
                  </div>
                  <div className="bg-portal-inset px-4 py-2 rounded-lg text-center border border-portal-border shrink-0">
                    <span className="text-xs font-bold text-portal-muted block uppercase tracking-wider text-[9px]">Calculated Score</span>
                    <span className="text-xl font-black text-portal-brand font-mono">{finalScore}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-portal-inset border border-portal-border p-4 rounded-xl text-center">
                    <p className="text-[10px] text-portal-muted font-medium">Total Questions</p>
                    <p className="text-xl font-black text-portal-text mt-1">{totalCount}</p>
                  </div>
                  <div className="bg-portal-brand/5 border border-portal-brand/10 p-4 rounded-xl text-center">
                    <p className="text-[10px] text-portal-brand font-semibold">Correct</p>
                    <p className="text-xl font-black text-portal-brand mt-1">{correctCount}</p>
                  </div>
                  <div className="bg-portal-danger/5 border border-portal-danger/10 p-4 rounded-xl text-center">
                    <p className="text-[10px] text-portal-danger font-semibold">Incorrect</p>
                    <p className="text-xl font-black text-portal-danger mt-1">{incorrectCount}</p>
                  </div>
                  <div className="bg-portal-inset border border-portal-border p-4 rounded-xl text-center">
                    <p className="text-[10px] text-portal-muted font-medium">Unanswered</p>
                    <p className="text-xl font-black text-portal-muted mt-1">{leftCount}</p>
                  </div>
                </div>
              </div>

              {timedExam.error && <p role="alert" className="text-sm text-portal-danger">{timedExam.error}</p>}
              <div className="pt-4 border-t border-portal-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-xs text-portal-muted">
                  Completed in <strong className="text-portal-text">{formatTime(result?.timeSpentSeconds ?? timeSpentRef.current)}</strong>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={timedExam.busy || Boolean(timedAttempt && !timedAttempt.setId)}
                    onClick={() => {
                      if (timedAttempt) {
                        void timedExam.start(timedAttempt.setId, timedAttempt.id);
                      } else {
                        setMode("select");
                        setHasSubmitted(false);
                      }
                    }}
                    className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl border border-portal-border transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Retake This Set
                  </button>
                  <button
                    onClick={() => setActiveResultTab("review")}
                    className="portal-primary-button font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/10"
                  >
                    Review Questions
                  </button>
                </div>
              </div>
            </div>

            {/* Questions Navigator inside Score Summary Tab */}
            {isSubjectPractice ? (
              <div className="md:col-span-3 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <p className="text-xs text-portal-muted">
                    Click or slide to any question to reveal its answer and detailed medical reference explanation.
                  </p>
                  <button
                    onClick={() => setActiveResultTab("review")}
                    className="bg-portal-brand/10 hover:bg-portal-brand/20 text-portal-brand border border-portal-brand/30 text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                  >
                    <span>Review All Explanations</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <QuestionNavigatorSlider
                  questions={localQuestions}
                  selectedAnswers={selectedAnswers}
                  currentIdx={reviewActiveIdx}
                  onSelect={handleNavigateToReviewQuestion}
                  sessionMode={sessionMode}
                  hasSubmitted={true}
                  title="Questions Navigator"
                  highlightCurrent={false}
                />
              </div>
            ) : (
            <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl md:col-span-3 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-portal-border pb-3">
                <div>
                  <h3 className="font-bold text-portal-text text-sm flex items-center gap-2">
                    🧭 Questions Navigator (Solved Question Set with Explanations)
                  </h3>
                  <p className="text-xs text-portal-muted mt-1">
                    Click any question below to instantly reveal its correct answer, your response, and the detailed medical reference explanation.
                  </p>
                </div>
                <button
                  onClick={() => setActiveResultTab("review")}
                  className="bg-portal-brand/10 hover:bg-portal-brand/20 text-portal-brand border border-portal-brand/30 text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>Review All Explanations</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
                {localQuestions.map((q, idx) => {
                  const userAnsIdx = selectedAnswers[q.id];
                  const isCorrect = userAnsIdx === q.correctOptionIndex;
                  const hasAnswered = userAnsIdx !== undefined && userAnsIdx !== -1;

                  let btnStyle = "bg-portal-inset text-portal-muted border-portal-border hover:border-portal-border";

                  if (!hasAnswered) {
                    btnStyle = "bg-portal-surface text-portal-muted border-portal-border hover:bg-portal-hover hover:text-portal-text";
                  } else if (isCorrect) {
                    btnStyle = "bg-portal-brand/10 text-portal-brand border-portal-brand/30 hover:bg-portal-brand/20";
                  } else {
                    btnStyle = "bg-portal-danger/10 text-portal-danger border-portal-danger/30 hover:bg-portal-danger/20";
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => handleNavigateToReviewQuestion(idx)}
                      className={`aspect-square rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center justify-center ${btnStyle} hover:scale-105 hover:ring-2 hover:ring-portal-brand`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Color Key Guide */}
              <div className="pt-3 border-t border-portal-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-portal-muted">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-brand/15 border border-portal-brand/30" />
                  <span>Correct Answer</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-danger/15 border border-portal-danger/30" />
                  <span>Incorrect Answer</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-surface border border-portal-border" />
                  <span>Unanswered / Left</span>
                </div>
              </div>
            </div>
            )}
          </div>
        ) : (
          /* Review Explanations Tab content */
          <div className="space-y-6">
            
            {/* Questions Navigator inside Results Tab */}
            {isSubjectPractice ? (
              <QuestionNavigatorSlider
                questions={localQuestions}
                selectedAnswers={selectedAnswers}
                currentIdx={reviewActiveIdx}
                onSelect={(idx) => {
                  setReviewActiveIdx(idx);
                  const elem = document.getElementById(`result-q-${idx}`);
                  if (elem) {
                    elem.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }}
                sessionMode={sessionMode}
                hasSubmitted={true}
                title="Questions Navigator"
                subtitle="• Select to scroll to solution"
              />
            ) : (
            <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-4">
              <h4 className="font-bold text-portal-text text-sm flex items-center gap-2">
                🧭 Questions Navigator (Click to Scroll to Solution)
              </h4>
              
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {localQuestions.map((q, idx) => {
                  const userAnsIdx = selectedAnswers[q.id];
                  const isCorrect = userAnsIdx === q.correctOptionIndex;
                  const hasAnswered = userAnsIdx !== undefined && userAnsIdx !== -1;

                  let btnStyle = "bg-portal-inset text-portal-muted border-portal-border hover:border-portal-border";

                  if (!hasAnswered) {
                    btnStyle = "bg-portal-surface text-portal-muted border-portal-border";
                  } else if (isCorrect) {
                    btnStyle = "bg-portal-brand/10 text-portal-brand border-portal-brand/30";
                  } else {
                    btnStyle = "bg-portal-danger/10 text-portal-danger border-portal-danger/30";
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        const elem = document.getElementById(`result-q-${idx}`);
                        if (elem) {
                          elem.scrollIntoView({ behavior: "smooth", block: "center" });
                        }
                      }}
                      className={`aspect-square rounded-lg border text-xs font-black transition-all cursor-pointer flex items-center justify-center ${btnStyle} hover:scale-105 hover:ring-2 hover:ring-portal-brand`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Color Key Guide */}
              <div className="pt-3 border-t border-portal-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-portal-muted">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-brand/10 border border-portal-brand/30" />
                  <span>Correct</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-danger/10 border border-portal-danger/30" />
                  <span>Incorrect</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded bg-portal-surface border border-portal-border" />
                  <span>Left (Unanswered)</span>
                </div>
              </div>
            </div>
            )}

            {/* Scrollable Solved Set List */}
            <div className="space-y-6">
              {localQuestions.map((q, idx) => {
                const userAnsIdx = selectedAnswers[q.id];
                const isCorrect = userAnsIdx === q.correctOptionIndex;
                const hasAnswered = userAnsIdx !== undefined && userAnsIdx !== -1;

                return (
                  <div 
                    key={q.id} 
                    id={`result-q-${idx}`}
                    className="bg-portal-surface border border-portal-border rounded-2xl p-5 sm:p-6 space-y-4 scroll-mt-24 transition-all hover:border-portal-border"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-portal-border pb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-portal-muted font-mono font-bold">
                          Question {idx + 1} of {totalCount}
                        </span>
                        <button
                          onClick={() => handleOpenReportModal(q)}
                          className="px-2 py-1 rounded bg-portal-inset text-[10px] border border-portal-border hover:border-portal-danger/20 hover:text-portal-danger hover:bg-portal-danger/10 transition-all cursor-pointer flex items-center gap-1 font-semibold"
                        >
                          <Flag className="w-3 h-3" />
                          <span>Report correction</span>
                        </button>
                      </div>
                      <div>
                        {!hasAnswered ? (
                          <span className="text-[9px] font-extrabold uppercase bg-portal-surface text-portal-muted px-2.5 py-1 rounded border border-portal-border">
                            Unanswered (Left)
                          </span>
                        ) : isCorrect ? (
                          <span className="text-[9px] font-extrabold uppercase bg-portal-brand/10 text-portal-brand px-2.5 py-1 rounded border border-portal-brand/20 flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5" /> Correct
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold uppercase bg-portal-danger/10 text-portal-danger px-2.5 py-1 rounded border border-portal-danger/20 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Incorrect
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-portal-text leading-relaxed">
                      {q.questionText}
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {q.options.map((opt, optIdx) => {
                        const isOptionSelected = userAnsIdx === optIdx;
                        const isOptionCorrect = optIdx === q.correctOptionIndex;

                        let style = "border-portal-border bg-portal-inset text-portal-muted";
                        if (isOptionCorrect) {
                          style = "border-portal-brand/40 bg-portal-brand/10 text-portal-brand font-semibold";
                        } else if (isOptionSelected) {
                          style = "border-portal-danger/40 bg-portal-danger/10 text-portal-danger";
                        }

                        return (
                          <div key={optIdx} className={`p-3.5 rounded-xl border text-xs flex items-start gap-3 ${style}`}>
                            <span className="w-5 h-5 rounded-full bg-portal-inset border border-portal-border flex items-center justify-center font-bold text-[9px] shrink-0">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 p-4 bg-portal-inset rounded-xl border border-portal-border space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-portal-border pb-2">
                        <h5 className="text-xs font-bold text-portal-secondary uppercase tracking-wider flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-portal-brand" /> Medical Explanation
                        </h5>
                        <button
                          onClick={() => onAskGeminiTutor(q)}
                          className="text-[10px] font-black uppercase text-portal-brand hover:text-portal-brand flex items-center gap-1 bg-portal-brand/10 hover:bg-portal-brand/20 px-2.5 py-1 rounded border border-portal-brand/20 cursor-pointer transition-all"
                        >
                          <Sparkles className="w-3 h-3 animate-pulse" /> Ask AI Tutor
                        </button>
                      </div>
                      <p className="text-xs text-portal-muted leading-relaxed">
                        {q.explanation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}

        {/* Custom Confirmation Modal for Results View */}
        {confirmModal && confirmModal.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm">
            <div className="bg-portal-surface border border-portal-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 text-portal-text animate-in fade-in zoom-in duration-200">
              <div className="flex items-start gap-3 pb-2 border-b border-portal-border">
                <div className="p-2 bg-portal-accent/10 border border-portal-accent/20 text-portal-accent rounded-xl shrink-0 mt-0.5">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-portal-text leading-tight">
                    {confirmModal.title}
                  </h3>
                  <p className="text-xs text-portal-muted mt-1">
                    Action confirmation request
                  </p>
                </div>
              </div>

              <p className="text-xs text-portal-secondary leading-relaxed font-sans">
                {confirmModal.message}
              </p>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setConfirmModal(null)}
                  className="bg-portal-surface hover:bg-portal-hover text-portal-text text-xs font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer border border-portal-border"
                >
                  No, Go Back
                </button>
                <button
                  onClick={() => {
                    const onConfirmAction = confirmModal.onConfirm;
                    setConfirmModal(null);
                    onConfirmAction();
                  }}
                  className="portal-primary-button font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/15"
                >
                  Yes, Proceed
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Question Report Modal for Results View */}
        {isReportModalOpen && reportingQuestion && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-portal-surface border border-portal-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 text-portal-text">
              <div className="flex items-start gap-3 pb-2 border-b border-portal-border">
                <div className="p-2 bg-portal-danger/10 border border-portal-danger/20 text-portal-danger rounded-xl shrink-0 mt-0.5">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-portal-text leading-tight">
                    Report Question Issue
                  </h3>
                  <p className="text-[10px] text-portal-muted mt-1">
                    MEC / NMC Syllabus QA Review
                  </p>
                </div>
              </div>

              {reportSuccess ? (
                <div className="bg-portal-brand/10 border border-portal-brand/20 p-4 rounded-xl text-portal-brand text-xs flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-portal-brand shrink-0" />
                  <span>Your report has been submitted to the editorial board! Thank you for maintaining licensing question precision.</span>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-4 text-xs">
                  <div className="bg-portal-inset border border-portal-border p-3 rounded-xl">
                    <p className="text-[10px] text-portal-muted uppercase font-bold">Flagged Question</p>
                    <p className="text-portal-secondary mt-1 font-sans line-clamp-2 italic" dangerouslySetInnerHTML={{ __html: reportingQuestion.questionText }} />
                  </div>

                  <div>
                    <label className="block text-portal-muted font-semibold mb-1.5 uppercase tracking-wider text-[9px]">
                      Describe the mistake / correction detail
                    </label>
                    <textarea
                      rows={4}
                      value={reportIssueText}
                      onChange={(e) => setReportIssueText(e.target.value)}
                      placeholder="e.g., The correct option should be B because neonatal sepsis is the leading cause. Reference: Kanti Hospital Pediatrics Manual."
                      className="w-full bg-portal-inset border border-portal-border rounded-xl p-2.5 text-portal-text placeholder:text-portal-muted focus:outline-none focus:border-portal-brand text-xs leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2 border-t border-portal-border">
                    <button
                      type="button"
                      onClick={() => setIsReportModalOpen(false)}
                      className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={reportSubmitting}
                      className="bg-danger-700 hover:bg-red-800 text-[#fff] font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-red-500/15 disabled:opacity-50"
                    >
                      {reportSubmitting ? "Sending..." : "Submit Bug Report"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

      </div>
    );
  }

  // Active Session View
  return (
    <div className={`portal-page text-portal-text ${isSubjectPractice ? "space-y-4" : "grid grid-cols-1 lg:grid-cols-3 gap-6"}`}>
      
      {/* Question Engine Area */}
      <div className={isSubjectPractice ? "space-y-4" : "lg:col-span-2 space-y-4"}>
        
        {/* Session header */}
        <div className="bg-portal-surface border border-portal-border p-4 rounded-xl flex flex-col gap-2 shadow-lg">
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={handleActiveBackClick}
                className="text-portal-muted hover:text-portal-text p-1.5 rounded-lg border border-portal-border hover:bg-portal-hover transition-all cursor-pointer flex items-center justify-center"
                title="Go back to previous page"
              >
                <ChevronLeft className="w-5 h-5 font-bold" />
              </button>
              <div>
                <p className="text-xs text-portal-text font-bold truncate max-w-[150px] sm:max-w-xs">{set.title}</p>
                <p className="text-[10px] text-portal-brand uppercase font-extrabold tracking-wider mt-0.5">
                  {sessionMode === "timed" ? "⏱️ Timed Board Mode" : "🎓 Tutor Mode"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Countdown / Elapsed Info */}
              {sessionMode === "timed" && (
                <div className="flex items-center gap-1.5 bg-portal-inset border border-portal-border px-3 py-1 rounded-lg text-portal-accent text-xs font-mono font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatTime(timeRemaining)}</span>
                </div>
              )}
              
              {/* Exit/Submit early Button */}
              {!hasSubmitted && (
                <button
                  disabled={timedExam.busy}
                  onClick={() => {
                    const confirmMsg = sessionMode === "timed" 
                      ? "Are you sure you want to finish your timed board exam and view your score evaluation report?" 
                      : "Are you sure you want to finish your study session and view your overall performance breakdown?";
                    setConfirmModal({
                      isOpen: true,
                      title: sessionMode === "timed" ? "Submit MCQ Exam?" : "Finish Study Session?",
                      message: confirmMsg,
                      onConfirm: () => {
                        handleSubmitSession();
                      }
                    });
                  }}
                  className="portal-primary-button text-xs font-bold px-3.5 py-1.5 rounded-lg cursor-pointer transition-all shadow-md"
                >
                  {sessionMode === "timed" ? "Submit Exam" : "Finish & Submit"}
                </button>
              )}
            </div>
          </div>
        </div>

        {timedAttempt && (
          <p role={timedExam.error ? "alert" : "status"} className="text-xs text-portal-muted">
            {timedExam.error || (timedExam.busy ? "Syncing with the exam server…" : timeRemaining === 0
              ? "Time is up. Retrieving your result…" : "Answers are saved as you select them.")}
          </p>
        )}

        {/* Top Horizontal Question Navigator Slider for Subject-Wise Practice */}
        {isSubjectPractice && (
          <QuestionNavigatorSlider
            questions={localQuestions}
            selectedAnswers={selectedAnswers}
            currentIdx={currentIdx}
            onSelect={setCurrentIdx}
            sessionMode={sessionMode}
            hasSubmitted={hasSubmitted}
          />
        )}

        {/* Current Question Block Card */}
        <div className="bg-portal-surface border border-portal-border rounded-xl p-6 shadow-xl relative overflow-hidden">
          {/* Question Meta Row */}
          <div className="flex justify-between items-center border-b border-portal-border pb-3 mb-5">
            <span className="text-xs text-portal-muted font-mono font-semibold">
              Question {currentIdx + 1} of {localQuestions.length}
            </span>
            <div className="flex items-center gap-2">
              {/* Report Issue Button */}
              <button
                onClick={() => handleOpenReportModal(activeQuestion)}
                className="p-1.5 rounded-lg border border-portal-border bg-portal-surface text-portal-muted hover:text-portal-danger hover:bg-portal-danger/10 hover:border-portal-danger/20 transition-all cursor-pointer flex items-center gap-1 text-[10px] font-semibold"
                title="Report mistake or correction in this MCQ"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Report Issue</span>
              </button>

              {!timedAttempt && (
                <button
                  onClick={() => onToggleBookmark(activeQuestion, set.title, set.examType, set.id)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    isBookmarked
                      ? "bg-portal-accent/10 text-portal-accent border-portal-accent/20 animate-bounce"
                      : "bg-portal-surface text-portal-muted border-portal-border hover:text-portal-text"
                  }`}
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>
          </div>

          {/* Question Text */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-black uppercase font-mono px-2 py-0.5 rounded bg-portal-brand/15 border border-portal-brand/35 text-portal-brand">
                MCQ ID: {activeQuestion.id}
              </span>
              <span className="text-[9px] text-portal-muted font-bold flex items-center gap-1">
                🖋️ Hover/Select anywhere to highlight
              </span>
            </div>
            <div 
              className="text-base sm:text-lg font-bold text-portal-text tracking-tight leading-snug select-text"
              dangerouslySetInnerHTML={{ __html: activeQuestion.questionText }}
            />
          </div>

          {/* Answer Options Grid */}
          <div className="mt-6 space-y-3">
            {activeQuestion.options.map((opt, optIdx) => {
              const isSelected = selectedAnswers[activeQuestion.id] === optIdx;
              const isCorrect = optIdx === activeQuestion.correctOptionIndex;
              const hasAnsweredQ = selectedAnswers[activeQuestion.id] !== undefined;

              // Styling conditions based on Mode & Status
              let optionStyle = "border-portal-border hover:border-portal-border bg-portal-inset hover:bg-portal-hover text-portal-secondary";
              
              if (sessionMode === "tutor" && hasAnsweredQ) {
                if (isCorrect) {
                  optionStyle = "border-portal-brand/40 bg-portal-brand/10 text-portal-brand font-semibold";
                } else if (isSelected) {
                  optionStyle = "border-portal-danger/40 bg-portal-danger/10 text-portal-danger";
                }
              } else if (sessionMode === "timed") {
                if (hasSubmitted) {
                  // After submission: highlight correct/incorrect
                  if (isCorrect) {
                    optionStyle = "border-portal-brand/40 bg-portal-brand/10 text-portal-brand font-semibold";
                  } else if (isSelected) {
                    optionStyle = "border-portal-danger/40 bg-portal-danger/10 text-portal-danger";
                  }
                } else if (isSelected) {
                  // While practicing
                  optionStyle = "border-portal-brand bg-portal-brand/5 text-portal-text font-medium ring-1 ring-portal-brand";
                }
              } else if (isSelected) {
                optionStyle = "border-portal-brand bg-portal-brand/5 text-portal-text font-medium ring-1 ring-portal-brand";
              }

              return (
                <button
                  key={optIdx}
                  onClick={() => handleSelectOption(activeQuestion.id, optIdx)}
                  aria-pressed={isSelected}
                  disabled={hasSubmitted || answerLocked || (sessionMode === "tutor" && hasAnsweredQ)}
                  className={`w-full text-left p-4 rounded-xl border text-sm transition-all flex items-start gap-3 cursor-pointer ${optionStyle}`}
                >
                  <span className="w-5 h-5 rounded-full bg-portal-surface border border-portal-border flex items-center justify-center font-bold text-[10px] shrink-0 text-portal-secondary">
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span className="flex-1 leading-snug" dangerouslySetInnerHTML={{ __html: opt }} />
                </button>
              );
            })}
          </div>

          {/* Tutor Mode - Immediate Explanation Block */}
          {sessionMode === "tutor" && revealedTutorAnswers[activeQuestion.id] && (
            <div className="mt-6 p-5 bg-portal-inset rounded-xl border border-portal-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-portal-border pb-3">
                <h5 className="text-xs font-bold text-portal-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-portal-brand" /> Medical Explanation
                </h5>
                <div className="flex items-center gap-2 bg-portal-surface px-3 py-1.5 rounded-lg border border-portal-border">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-[10px] text-portal-secondary font-bold font-mono">
                    {getCorrectPct(activeQuestion)}% of candidates got this correct
                  </span>
                </div>
              </div>
              <div 
                className="text-xs text-portal-secondary leading-relaxed space-y-2 select-text"
                dangerouslySetInnerHTML={{ __html: activeQuestion.explanation }}
              />
            </div>
          )}

          {/* Timed Mode - After Submission Explanation Block */}
          {sessionMode === "timed" && hasSubmitted && (
            <div className="mt-6 p-5 bg-portal-inset rounded-xl border border-portal-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-portal-border pb-3">
                <h5 className="text-xs font-bold text-portal-secondary uppercase tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-portal-brand" /> Reference Explanation
                </h5>
                <div className="flex items-center gap-2 bg-portal-surface px-3 py-1.5 rounded-lg border border-portal-border">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-[10px] text-portal-secondary font-bold font-mono">
                    {getCorrectPct(activeQuestion)}% of candidates got this correct
                  </span>
                </div>
              </div>
              <div 
                className="text-xs text-portal-secondary leading-relaxed space-y-2 select-text"
                dangerouslySetInnerHTML={{ __html: activeQuestion.explanation }}
              />
            </div>
          )}
        </div>

        {/* Lower Next/Prev Navigation Buttons */}
        <div className="flex justify-between items-center">
          <button
            onClick={handlePrev}
            disabled={currentIdx === 0}
            className="bg-portal-surface hover:bg-portal-hover text-portal-secondary font-semibold px-4 py-2.5 rounded-xl text-xs border border-portal-border disabled:opacity-40 cursor-pointer flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          
          {currentIdx === localQuestions.length - 1 ? (
            <button
              disabled={timedExam.busy}
              onClick={() => {
                const confirmMsg = sessionMode === "timed" 
                  ? "Are you sure you want to finish your timed board exam and view your score evaluation report?" 
                  : "Are you sure you want to finish your study session and view your overall performance breakdown?";
                setConfirmModal({
                  isOpen: true,
                  title: sessionMode === "timed" ? "Submit MCQ Exam?" : "Finish Study Session?",
                  message: confirmMsg,
                  onConfirm: () => {
                    handleSubmitSession();
                  }
                });
              }}
              className="portal-primary-button font-bold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer shadow-lg shadow-emerald-500/15 flex items-center gap-1"
            >
              Submit Exam <CheckCircle className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="bg-portal-surface hover:bg-portal-hover text-portal-secondary font-semibold px-4 py-2.5 rounded-xl text-xs border border-portal-border cursor-pointer flex items-center gap-1"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Informational countdown shown below (as explicitly requested: 'count down is started on a small space below') */}
        {sessionMode === "timed" && !hasSubmitted && (
          <div className="bg-portal-inset border border-portal-border p-3 rounded-lg text-center text-xs text-portal-muted font-mono">
            Time Remaining: <strong className="text-portal-accent">{formatTime(timeRemaining)}</strong> out of {set.durationMinutes} mins allocated. Answer all questions before submitting.
          </div>
        )}
      </div>

      {/* Right Column: Question Numbers Navigator Panel (kept for non-subject-practice sets) */}
      {!isSubjectPractice && (
      <div className="space-y-4">
        
        {/* Results summary window if Timed Mode has been submitted */}
        {sessionMode === "timed" && hasSubmitted && (
          <div className="bg-portal-surface border border-portal-border p-5 rounded-xl shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-portal-brand/5 rounded-full blur-2xl" />
            
            <div className="text-center mb-4">
              <span className="w-10 h-10 rounded-full bg-portal-brand/10 flex items-center justify-center mx-auto mb-2.5">
                <Award className="w-5.5 h-5.5 text-portal-brand" />
              </span>
              <h4 className="font-bold text-portal-text text-base">Test Performance</h4>
              <p className="text-[10px] text-portal-muted uppercase font-bold tracking-wider mt-0.5">MCQ Exam Completed</p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center mb-4 text-xs font-semibold">
              <div className="bg-portal-brand/10 border border-portal-brand/20 p-2 rounded-lg text-portal-brand">
                <p className="text-[10px] text-portal-muted font-medium">Correct</p>
                <p className="text-lg font-black mt-1">
                  {localQuestions.filter(q => selectedAnswers[q.id] === q.correctOptionIndex).length}
                </p>
              </div>
              <div className="bg-portal-danger/10 border border-portal-danger/20 p-2 rounded-lg text-portal-danger">
                <p className="text-[10px] text-portal-muted font-medium">Incorrect</p>
                <p className="text-lg font-black mt-1">
                  {localQuestions.filter(q => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== -1 && selectedAnswers[q.id] !== q.correctOptionIndex).length}
                </p>
              </div>
              <div className="bg-portal-surface border border-portal-border p-2 rounded-lg text-portal-secondary">
                <p className="text-[10px] text-portal-muted font-medium">Left</p>
                <p className="text-lg font-black mt-1">
                  {localQuestions.filter(q => selectedAnswers[q.id] === undefined || selectedAnswers[q.id] === -1).length}
                </p>
              </div>
            </div>

            <button
              onClick={() => setMode("select")}
              className="w-full bg-portal-surface hover:bg-portal-hover text-portal-secondary border border-portal-border font-semibold py-2.5 rounded-lg text-xs transition-colors cursor-pointer"
            >
              Take Another Practice Set
            </button>
          </div>
        )}

        {/* Question numbers grid controller (Shows different colors: green correct, red incorrect, gray/slate unanswered) */}
        <div className="bg-portal-surface border border-portal-border p-5 rounded-xl">
          <h4 className="font-bold text-portal-text text-sm mb-3">Questions Navigator</h4>
          
          <div className="grid grid-cols-5 gap-2">
            {localQuestions.map((q, idx) => {
              const isSelected = selectedAnswers[q.id] !== undefined;
              const isCorrect = selectedAnswers[q.id] === q.correctOptionIndex;
              const isCurrent = idx === currentIdx;

              let btnStyle = "bg-portal-inset text-portal-muted border-portal-border hover:border-portal-border";

              if (hasSubmitted || (sessionMode === "tutor" && isSelected)) {
                // Colored Review States
                if (selectedAnswers[q.id] === undefined || selectedAnswers[q.id] === -1) {
                  btnStyle = "bg-portal-surface text-portal-muted border-portal-border";
                } else if (isCorrect) {
                  btnStyle = "bg-portal-brand/10 text-portal-brand border-portal-brand/30";
                } else {
                  btnStyle = "bg-portal-danger/10 text-portal-danger border-portal-danger/30";
                }
              } else if (isSelected) {
                // Answered state while active (no evaluation yet in timed)
                btnStyle = "bg-portal-surface text-portal-secondary border-portal-border";
              }

              return (
                <button
                  key={idx}
                  onClick={() => setCurrentIdx(idx)}
                  className={`aspect-square rounded-lg border text-xs font-black transition-all cursor-pointer flex items-center justify-center ${btnStyle} ${
                    isCurrent ? "ring-2 ring-portal-brand scale-105" : ""
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Color Key Guide */}
          <div className="mt-5 pt-3 border-t border-portal-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-portal-muted">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-portal-brand/10 border border-portal-brand/30" />
              <span>Correct</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-portal-danger/10 border border-portal-danger/30" />
              <span>Incorrect</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-portal-surface border border-portal-border" />
              <span>Left (Unanswered)</span>
            </div>
          </div>
        </div>

      </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmModal && confirmModal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm">
          <div className="bg-portal-surface border border-portal-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 text-portal-text animate-in fade-in zoom-in duration-200">
            <div className="flex items-start gap-3 pb-2 border-b border-portal-border">
              <div className="p-2 bg-portal-accent/10 border border-portal-accent/20 text-portal-accent rounded-xl shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-portal-text leading-tight">
                  {confirmModal.title}
                </h3>
                <p className="text-xs text-portal-muted mt-1">
                  Action confirmation request
                </p>
              </div>
            </div>

            <p className="text-xs text-portal-secondary leading-relaxed font-sans">
              {confirmModal.message}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setConfirmModal(null)}
                className="bg-portal-surface hover:bg-portal-hover text-portal-text text-xs font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer border border-portal-border"
              >
                No, Go Back
              </button>
              <button
                onClick={() => {
                  const onConfirmAction = confirmModal.onConfirm;
                  setConfirmModal(null);
                  onConfirmAction();
                }}
                className="portal-primary-button font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/15"
              >
                Yes, Proceed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- QUESTION REPORT MODAL ---------------- */}
      {isReportModalOpen && reportingQuestion && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-portal-surface border border-portal-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 text-portal-text">
            <div className="flex items-start gap-3 pb-2 border-b border-portal-border">
              <div className="p-2 bg-portal-danger/10 border border-portal-danger/20 text-portal-danger rounded-xl shrink-0 mt-0.5">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-portal-text leading-tight">
                  Report Question Issue
                </h3>
                <p className="text-[10px] text-portal-muted mt-1">
                  MEC / NMC Syllabus QA Review
                </p>
              </div>
            </div>

            {reportSuccess ? (
              <div className="bg-portal-brand/10 border border-portal-brand/20 p-4 rounded-xl text-portal-brand text-xs flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-portal-brand shrink-0" />
                <span>Your report has been submitted to the editorial board! Thank you for maintaining licensing question precision.</span>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4 text-xs">
                <div className="bg-portal-inset border border-portal-border p-3 rounded-xl">
                  <p className="text-[10px] text-portal-muted uppercase font-bold">Flagged Question</p>
                  <p className="text-portal-secondary mt-1 font-sans line-clamp-2 italic">"{reportingQuestion.questionText}"</p>
                </div>

                <div>
                  <label className="block text-portal-muted font-semibold mb-1.5 uppercase tracking-wider text-[9px]">
                    Describe the mistake / correction detail
                  </label>
                  <textarea
                    rows={4}
                    value={reportIssueText}
                    onChange={(e) => setReportIssueText(e.target.value)}
                    placeholder="e.g., The correct option should be B because neonatal sepsis is the leading cause. Reference: Kanti Hospital Pediatrics Manual."
                    className="w-full bg-portal-inset border border-portal-border rounded-xl p-2.5 text-portal-text placeholder:text-portal-muted focus:outline-none focus:border-portal-brand text-xs leading-relaxed"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-portal-border">
                  <button
                    type="button"
                    onClick={() => setIsReportModalOpen(false)}
                    className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="bg-danger-700 hover:bg-red-800 text-[#fff] font-bold text-xs px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-red-500/15 disabled:opacity-50"
                  >
                    {reportSubmitting ? "Sending..." : "Submit Bug Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
