/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  History, 
  Calendar, 
  Trophy, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  HelpCircle,
  Eye,
  RotateCcw,
  Sparkles,
  ArrowRight,
  TrendingUp
} from "lucide-react";
import { UserProgress, QuestionSet } from "../types";

interface TestHistoryViewProps {
  progressList: UserProgress[];
  isLoading: boolean;
  loadError: string;
  onRetry: () => void;
  allSets: QuestionSet[];
  onSelectSet: (setId: string) => void;
  onReviewTimedExam: (id: string) => void;
  onNavigateToDashboard: () => void;
}

export default function TestHistoryView({
  progressList,
  isLoading,
  loadError,
  onRetry,
  allSets,
  onSelectSet,
  onReviewTimedExam,
  onNavigateToDashboard
}: TestHistoryViewProps) {
  const [filterMode, setFilterMode] = useState<"all" | "timed" | "tutor">("all");

  const filteredHistory = progressList.filter(p => {
    if (filterMode !== "all" && p.mode !== filterMode) return false;
    return true;
  });

  // Global metrics
  const totalCompleted = progressList.length;
  const timedCompleted = progressList.filter(p => p.mode === "timed").length;
  const tutorCompleted = progressList.filter(p => p.mode === "tutor").length;

  const avgCorrectPct = totalCompleted > 0
    ? Math.round(
        (progressList.reduce((sum, p) => sum + (p.totalQuestions > 0 ? p.correctAnswersCount / p.totalQuestions : 0), 0) / totalCompleted) * 100
      )
    : 0;

  const totalTimeSec = progressList.reduce((sum, p) => sum + (Number(p.timeSpentSeconds) || 0), 0);
  const totalTimeMin = Math.round(totalTimeSec / 60);

  const getExamLabel = (examType?: string) => {
    if (!examType) return "General Practice";
    const labels: Record<string, string> = {
      "mec-ug": "MEC-UG",
      "mec-pg": "MEC-PG",
      "nmcle": "NMCLE",
      "ku-mcq": "KU MCQ",
      "loksewa": "Loksewa"
    };
    return labels[examType] || examType.toUpperCase();
  };

  return (
    <div className="portal-page space-y-6 text-portal-text">
      
      {/* Page Header */}
      <div className="bg-portal-surface p-6 rounded-2xl border border-portal-border shadow-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-portal-text tracking-tight flex items-center gap-2.5">
            <History className="w-6 h-6 text-portal-brand" />
            My Test Practice History
          </h2>
          <p className="text-portal-muted text-sm mt-1">
            Review detailed reports, scores, answer keys, and diagnostic insights of your mock simulations.
          </p>
        </div>
        <button
          onClick={onNavigateToDashboard}
          className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl border border-portal-border transition-colors cursor-pointer self-start sm:self-center"
        >
          Back to Dashboard
        </button>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-portal-border bg-portal-surface p-4 text-sm">
          <span>{loadError}</span>
          <button type="button" onClick={onRetry} className="portal-primary-button rounded-lg px-3 py-1.5">Retry</button>
        </div>
      )}

      {/* History Scorecard Summary */}
      {totalCompleted > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-portal-surface border border-portal-border p-5 rounded-xl flex items-center gap-4">
            <div className="w-12 h-12 bg-portal-brand/10 border border-portal-brand/20 rounded-xl flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-portal-brand" />
            </div>
            <div>
              <p className="text-xs text-portal-muted font-medium">Average Success</p>
              <h3 className="text-xl font-black text-portal-text mt-1">{avgCorrectPct}%</h3>
              <p className="text-[10px] text-portal-muted font-semibold mt-0.5">Overall accuracy rate</p>
            </div>
          </div>

          <div className="bg-portal-surface border border-portal-border p-5 rounded-xl flex items-center gap-4">
            <div className="w-12 h-12 bg-portal-brand/10 border border-portal-brand/20 rounded-xl flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5 text-portal-brand" />
            </div>
            <div>
              <p className="text-xs text-portal-muted font-medium">Completed Sets</p>
              <h3 className="text-xl font-black text-portal-text mt-1">{totalCompleted}</h3>
              <p className="text-[10px] text-portal-muted font-semibold mt-0.5">
                {timedCompleted} Timed | {tutorCompleted} Tutor
              </p>
            </div>
          </div>

          <div className="bg-portal-surface border border-portal-border p-5 rounded-xl flex items-center gap-4">
            <div className="w-12 h-12 bg-portal-accent/10 border border-portal-accent/20 rounded-xl flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-portal-accent" />
            </div>
            <div>
              <p className="text-xs text-portal-muted font-medium">Total Time Spent</p>
              <h3 className="text-xl font-black text-portal-text mt-1">
                {totalTimeMin} <span className="text-xs text-portal-muted font-normal">mins</span>
              </h3>
              <p className="text-[10px] text-portal-muted font-semibold mt-0.5">Active simulation minutes</p>
            </div>
          </div>
        </div>
      )}

      {/* Main List Area */}
      <div className="space-y-4">
        
        {/* Filter controls */}
        <div className="flex gap-2 border-b border-portal-border pb-2">
          <button
            onClick={() => setFilterMode("all")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              filterMode === "all" ? "bg-portal-surface text-portal-text" : "text-portal-muted hover:text-portal-text"
            }`}
          >
            All Modes ({totalCompleted})
          </button>
          <button
            onClick={() => setFilterMode("timed")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              filterMode === "timed" ? "bg-portal-surface text-portal-text" : "text-portal-muted hover:text-portal-text"
            }`}
          >
            Timed Mode ({timedCompleted})
          </button>
          <button
            onClick={() => setFilterMode("tutor")}
            className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              filterMode === "tutor" ? "bg-portal-surface text-portal-text" : "text-portal-muted hover:text-portal-text"
            }`}
          >
            Tutor Mode ({tutorCompleted})
          </button>
        </div>

        {isLoading && progressList.length === 0 ? (
          <p role="status" className="rounded-xl border border-portal-border bg-portal-surface p-6 text-sm text-portal-muted">
            Loading your report…
          </p>
        ) : filteredHistory.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredHistory.map((run) => {
              const savedSet = allSets.find(set => set.id === run.setId);
              const title = run.title || savedSet?.title ||
                (run.setId.startsWith("subject-practice-") ? "Subject Practice" : "Deleted/Unknown Practice Set");
              const scorePct = run.totalQuestions > 0 ? Math.round((run.correctAnswersCount / run.totalQuestions) * 100) : 0;
              const formattedDate = new Date(run.completedAt).toLocaleString("en-NP", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
              });

              return (
                <div 
                  key={run.examAttemptId ? `exam-${run.examAttemptId}` : `${run.setId}-${run.completedAt}`}
                  className="bg-portal-surface border border-portal-border hover:border-portal-border p-5 rounded-xl transition-all flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div className="space-y-2">
                    {/* Tags line */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-extrabold uppercase bg-portal-brand/10 text-portal-brand border border-portal-brand/15 px-2 py-0.5 rounded">
                        {getExamLabel(run.examType || savedSet?.examType)}
                      </span>
                      <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded ${
                        run.mode === "timed" 
                          ? "bg-portal-accent/10 text-portal-accent border border-portal-accent/15"
                          : "bg-portal-brand/10 text-portal-brand border border-portal-brand/15"
                      }`}>
                        {run.mode === "timed" ? "Timed Exam" : "Tutor Practice"}
                      </span>
                      <span className="text-[10px] text-portal-muted flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {formattedDate}
                      </span>
                    </div>

                    {/* Paper Title */}
                    <h3 className="text-base font-bold text-portal-text tracking-tight">
                      {title}
                    </h3>

                    {/* Meta stats */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-portal-muted">
                      <span className="flex items-center gap-1 text-portal-brand">
                        <CheckCircle className="w-3.5 h-3.5" /> {run.correctAnswersCount} Correct
                      </span>
                      <span className="text-portal-muted">•</span>
                      <span className="flex items-center gap-1 text-portal-danger">
                        <AlertTriangle className="w-3.5 h-3.5" /> {run.incorrectAnswersCount} Incorrect
                      </span>
                      <span className="text-portal-muted">•</span>
                      <span className="flex items-center gap-1 text-portal-muted">
                        <HelpCircle className="w-3.5 h-3.5" /> {run.leftAnswersCount} Unanswered
                      </span>
                      <span className="text-portal-muted">•</span>
                      <span className="flex items-center gap-1 text-portal-muted">
                        <Clock className="w-3.5 h-3.5" /> {Math.floor(run.timeSpentSeconds / 60)}m {run.timeSpentSeconds % 60}s
                      </span>
                    </div>
                  </div>

                  {/* Actions & Big Score Percentage */}
                  <div className="flex items-center gap-4 shrink-0 self-end md:self-center">
                    <div className="text-right">
                      <span className={`text-2xl font-black ${
                        scorePct >= 80 
                          ? "text-portal-brand"
                          : scorePct >= 50 
                            ? "text-portal-accent"
                            : "text-portal-danger"
                      }`}>
                        {scorePct}%
                      </span>
                      <p className="text-[10px] text-portal-muted font-semibold uppercase tracking-wider mt-0.5">Accuracy</p>
                    </div>

                    {(run.examAttemptId || savedSet) && (
                      <button
                        onClick={() => run.examAttemptId ? onReviewTimedExam(run.examAttemptId) : onSelectSet(run.setId)}
                        className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-3.5 py-2 rounded-lg border border-portal-border flex items-center gap-1.5 transition-colors cursor-pointer"
                        title={run.examAttemptId ? "Review questions and explanations" : "Practice this paper again"}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{run.examAttemptId ? "Review" : "Practice again"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          !loadError && <div className="bg-portal-surface border border-portal-border p-12 rounded-xl text-center text-portal-muted">
            <History className="w-12 h-12 text-portal-muted mx-auto mb-3" />
            <h3 className="font-semibold text-portal-secondary">No test runs found</h3>
            <p className="text-xs text-portal-muted mt-1 max-w-sm mx-auto">
              {filterMode === "all" 
                ? "You haven't completed any practice runs yet. Select a mock set or past question block to begin." 
                : `You don't have any results in ${filterMode} mode yet.`}
            </p>
            <button
              onClick={onNavigateToDashboard}
              className="mt-5 portal-primary-button font-bold px-4 py-2 rounded-lg text-xs cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              Start Practicing Now
            </button>
          </div>
        )}

      </div>
      
    </div>
  );
}
