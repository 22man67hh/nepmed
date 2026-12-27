/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  MapPin,
  Play,
  TrendingUp,
  AlertCircle
} from "lucide-react";
import { canOpenPaper, resolveExam } from "../studentPapers";
import { UserProfile, UserProgress, QuestionSet, CMSContent, Exam } from "../types";
import { ExamBackdrop } from "./ExamImage";

interface DashboardViewProps {
  userProfile: UserProfile;
  loading: boolean;
  historyLoading: boolean;
  paperLoadFailed: boolean;
  historyError: string;
  onRetryHistory: () => void;
  onReviewTimedExam: (id: string) => void;
  targetExam: string;
  progressList: UserProgress[];
  allSets: QuestionSet[];
  onSelectExamPage: () => void;
  onSelectSet: (setId: string) => void;
  cmsContent: CMSContent;
  onSelectSubjectPractice?: () => void;
  onViewHistory?: () => void;
  userName?: string;
  dbExams?: Exam[];
}

type PaperFilter = "all" | "past-year" | "mock-test" | "free";

const LOKSEWA_PROVINCES = [
  { id: "all", label: "All provinces" },
  { id: "central", label: "Central" },
  { id: "koshi", label: "Koshi" },
  { id: "bagmati", label: "Bagmati" },
  { id: "madesh", label: "Madhesh" },
  { id: "gandaki", label: "Gandaki" },
  { id: "lumbini", label: "Lumbini" },
  { id: "karnali", label: "Karnali" },
  { id: "sudurpaschim", label: "Sudurpaschim" }
];

function formatStudyTime(totalSeconds: number): string {
  const totalMinutes = Math.round(totalSeconds / 60);
  if (totalMinutes <= 0) return "0m";
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getAccuracyPct(p: UserProgress): number {
  if (!p.totalQuestions || p.totalQuestions <= 0) return 0;
  return Math.round((p.correctAnswersCount / p.totalQuestions) * 100);
}

export default function DashboardView({
  targetExam,
  userProfile,
  loading,
  historyLoading,
  paperLoadFailed,
  historyError,
  onRetryHistory,
  onReviewTimedExam,
  progressList,
  allSets,
  onSelectExamPage,
  onSelectSet,
  cmsContent,
  onSelectSubjectPractice,
  onViewHistory,
  userName,
  dbExams = []
}: DashboardViewProps) {
  const [selectedProvince, setSelectedProvince] = useState<string>("all");
  const [paperFilter, setPaperFilter] = useState<PaperFilter>("all");

  const examRecord = dbExams.find(
    exam => (exam.slug || exam.code) === targetExam || String(exam.id) === targetExam
  );
  const examImage = examRecord?.image;

  // Exam labels dynamically from DB when available
  const examLabels: Record<string, string> = useMemo(() => {
    if (dbExams && dbExams.length > 0) {
      return dbExams.reduce<Record<string, string>>((acc, exam) => {
        acc[exam.slug || exam.code || String(exam.id)] = exam.name;
        return acc;
      }, {});
    }
    return {
      "mec-ug": "MEC-UG Undergraduate",
      "mec-pg": "MEC-PG Postgraduate",
      nmcle: "NMCLE Licensing Board",
      "ku-mcq": "Kathmandu University Entrance",
      loksewa: "Loksewa Medical Officer"
    };
  }, [dbExams]);

  const currentExamLabel = examLabels[targetExam] || targetExam.toUpperCase();
  const firstName = userName?.trim().split(/\s+/)[0] || "";

  const province = targetExam === "loksewa" ? selectedProvince : "all";
  const examSets = useMemo(() => allSets.filter(set =>
    set.examType === targetExam && (province === "all" || set.province === province)
  ), [allSets, targetExam, province]);

  const examProgress = useMemo(() => {
    const sets = new Map(allSets.map(set => [set.id, set]));
    return progressList.filter(run => {
      const set = sets.get(run.setId);
      const exam = run.examType ? resolveExam(run.examType, dbExams) : set?.examType;
      return exam === targetExam && (province === "all" || (run.province ?? set?.province) === province);
    });
  }, [progressList, allSets, dbExams, targetExam, province]);

  // Per-set completion lookup (best accuracy & attempt count)
  const setStatsMap = useMemo(() => {
    const map = new Map<string, { attempts: number; bestPct: number; bestScore: number }>();
    examProgress.forEach(p => {
      const pct = getAccuracyPct(p);
      const existing = map.get(p.setId);
      if (!existing) {
        map.set(p.setId, { attempts: 1, bestPct: pct, bestScore: p.score });
      } else {
        map.set(p.setId, {
          attempts: existing.attempts + 1,
          bestPct: Math.max(existing.bestPct, pct),
          bestScore: Math.max(existing.bestScore, p.score)
        });
      }
    });
    return map;
  }, [examProgress]);

  // Core KPI metrics
  const totalAttempts = examProgress.length;
  const completedSetsCount = examSets.filter(s => setStatsMap.has(s.id)).length;
  const averageCorrectPct =
    totalAttempts > 0
      ? Math.round(
          examProgress.reduce((sum, p) => sum + getAccuracyPct(p), 0) / totalAttempts
        )
      : 0;
  const totalTimeSpentSeconds = examProgress.reduce(
    (sum, p) => sum + (Number(p.timeSpentSeconds) || 0),
    0
  );
  const bestScore =
    totalAttempts > 0
      ? Math.max(...examProgress.map(p => Number(p.score) || 0))
      : null;

  // Smart next paper CTA
  const availablePapers = examSets.filter(set => set.questionCount !== 0 && canOpenPaper(set, userProfile));
  const nextPaper = availablePapers.find(set => !setStatsMap.has(set.id)) || availablePapers[0];

  // Sorted attempts (newest first for Recent Activity, chronological for trend chart)
  const sortedDesc = useMemo(
    () =>
      [...examProgress].sort(
        (a, b) => Date.parse(b.completedAt || "") - Date.parse(a.completedAt || "")
      ),
    [examProgress]
  );

  const recentAttempts = sortedDesc.slice(0, 4);

  const chartData = useMemo(() => {
    return sortedDesc
      .slice(0, 6)
      .reverse()
      .map((p, idx) => {
        const set = allSets.find(s => s.id === p.setId);
        const rawTitle = (p.title || set?.title || `Test ${idx + 1}`)
          .replace(/\b(Questions|Practice)\b/gi, "")
          .trim();
        return {
          label: rawTitle.length > 12 ? `${rawTitle.slice(0, 12)}…` : rawTitle,
          pct: getAccuracyPct(p),
          score: p.score
        };
      });
  }, [sortedDesc, allSets]);

  // SVG chart geometry
  const chartWidth = 520;
  const chartHeight = 180;
  const padX = 36;
  const padTop = 22;
  const padBottom = 34;
  const plotW = chartWidth - padX * 2;
  const plotH = chartHeight - padTop - padBottom;

  const chartPoints = chartData.map((d, idx) => {
    const x =
      chartData.length > 1
        ? padX + (idx * plotW) / (chartData.length - 1)
        : padX + plotW / 2;
    const y = padTop + plotH - (d.pct / 100) * plotH;
    return { ...d, x, y };
  });

  const linePath = chartPoints
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
    .join(" ");

  const areaPath =
    chartPoints.length > 1
      ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${padTop + plotH} L ${chartPoints[0].x} ${padTop + plotH} Z`
      : "";

  // Paper list counts & filtered list
  const pastCount = examSets.filter(s => s.type === "past-year").length;
  const mockCount = examSets.filter(s => s.type !== "past-year").length;
  const freeCount = examSets.filter(s => s.isFree).length;

  const filteredSets = useMemo(() => {
    switch (paperFilter) {
      case "past-year":
        return examSets.filter(s => s.type === "past-year");
      case "mock-test":
        return examSets.filter(s => s.type !== "past-year");
      case "free":
        return examSets.filter(s => s.isFree);
      default:
        return examSets;
    }
  }, [examSets, paperFilter]);

  const filterTabs: { id: PaperFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: examSets.length },
    { id: "past-year", label: "Past Papers", count: pastCount },
    { id: "mock-test", label: "Mock Tests", count: mockCount },
    { id: "free", label: "Free", count: freeCount }
  ];

  const showProgress = !historyLoading && !historyError;
  if (loading) {
    return <p className="portal-page text-portal-muted" role="status">Loading exam papers…</p>;
  }

  if (paperLoadFailed) {
    return (
      <div className="portal-page space-y-3 text-portal-text" role="alert">
        <p>Your exam papers could not be loaded.</p>
        <button type="button" className="portal-primary-button px-4 py-2 rounded"
          onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="portal-page space-y-5 text-portal-text">
      {/* Greeting & Target Exam Action Header */}
      <section className="relative isolate overflow-hidden bg-portal-surface border border-portal-border p-5 sm:p-6 space-y-5">
        <ExamBackdrop image={examImage} />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-portal-text tracking-tight">
                  {firstName ? `Welcome back, ${firstName}` : "Study Dashboard"}
                </h1>
                <span className="text-[11px] font-semibold text-portal-brand bg-portal-surface border border-portal-brand/25 px-2 py-0.5 rounded-md truncate max-w-[220px]">
                  {currentExamLabel}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-portal-muted mt-1">
                {examSets.length > 0
                  ? `${examSets.length} practice ${examSets.length === 1 ? "paper" : "papers"} available${showProgress ? ` · ${completedSetsCount} completed` : ""}`
                  : cmsContent?.dashboardLabels?.papersAvailable ||
                    "Choose a practice mode below to begin preparing."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {nextPaper && showProgress ? (
              <button
                type="button"
                onClick={() => onSelectSet(nextPaper.id)}
                className="portal-primary-button inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{setStatsMap.has(nextPaper.id) ? "Practice Again" : completedSetsCount > 0 ? "Start Next Paper" : "Start Practicing"}</span>
              </button>
            ) : (
              onSelectSubjectPractice && (
                <button
                  type="button"
                  onClick={onSelectSubjectPractice}
                  className="portal-primary-button inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Open Subject Practice</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Province Switcher for Loksewa */}
        {targetExam === "loksewa" && (
          <div className="pt-4 border-t border-portal-border space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-portal-secondary">
              <MapPin className="w-3.5 h-3.5 text-portal-brand" />
              <span>Province / Arena</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {LOKSEWA_PROVINCES.map(prov => {
                const isSelected = selectedProvince === prov.id;
                return (
                  <button
                    key={prov.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => { setSelectedProvince(prov.id); setPaperFilter("all"); }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-portal-brand/10 text-portal-brand border-portal-brand/40"
                        : "bg-portal-inset text-portal-muted border-portal-border hover:text-portal-text hover:border-portal-control"
                    }`}
                  >
                    {prov.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {historyLoading && <p role="status">Loading study progress…</p>}
      {historyError && (
        <div role="alert" className="flex items-center gap-3 text-sm">
          {historyError}
          <button type="button" className="underline" onClick={onRetryHistory}>Try again</button>
        </div>
      )}
      {showProgress && (
        <section
          aria-label="Study statistics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-portal-border border border-portal-border rounded-none overflow-hidden"
        >
          <div className="bg-portal-surface p-4 sm:p-5">
            <p className="text-[11px] font-medium text-portal-muted">Tests Taken</p>
            <p className="text-2xl font-bold text-portal-text tabular-nums mt-1.5 leading-none">
              {totalAttempts}
            </p>
            <p className="text-[11px] text-portal-muted mt-2 tabular-nums">
              {examSets.length > 0
                ? `${completedSetsCount} of ${examSets.length} unique papers`
                : "No papers available"}
            </p>
          </div>

          <div className="bg-portal-surface p-4 sm:p-5">
            <p className="text-[11px] font-medium text-portal-muted">Avg. Accuracy</p>
            <p className="text-2xl font-bold text-portal-text tabular-nums mt-1.5 leading-none">
              {totalAttempts > 0 ? `${averageCorrectPct}%` : "—"}
            </p>
            <div className="mt-2.5 h-1.5 w-full bg-portal-inset rounded-none overflow-hidden">
              <div
                className="h-full bg-portal-brand rounded-none transition-all duration-500"
                style={{ width: `${totalAttempts > 0 ? averageCorrectPct : 0}%` }}
              />
            </div>
          </div>

          <div className="bg-portal-surface p-4 sm:p-5">
            <p className="text-[11px] font-medium text-portal-muted">Best Score</p>
            <p className="text-2xl font-bold text-portal-text tabular-nums mt-1.5 leading-none">
              {bestScore !== null ? bestScore : "—"}
            </p>
            <p className="text-[11px] text-portal-muted mt-2">
              {bestScore !== null ? "Highest recorded score" : "Take a test to record"}
            </p>
          </div>

          <div className="bg-portal-surface p-4 sm:p-5">
            <p className="text-[11px] font-medium text-portal-muted">Study Time</p>
            <p className="text-2xl font-bold text-portal-text tabular-nums mt-1.5 leading-none">
              {formatStudyTime(totalTimeSpentSeconds)}
            </p>
            <p className="text-[11px] text-portal-muted mt-2">
              For this selection
            </p>
          </div>
        </section>
      )}

      {/* Practice modes */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onSelectExamPage}
          className="relative isolate overflow-hidden text-left bg-portal-surface border border-portal-border border-l-2 border-l-portal-brand rounded-none p-5 hover:bg-portal-inset hover:border-portal-brand/50 transition-colors group cursor-pointer flex flex-col justify-between gap-4"
        >
          <ExamBackdrop image={examImage} />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-portal-brand bg-portal-brand/10 border border-portal-brand/25 px-1.5 py-0.5 rounded-sm">
                Exam Simulation
              </span>
              <span className="text-[11px] font-mono text-portal-muted tabular-nums">
                {examSets.length} {examSets.length === 1 ? "set" : "sets"}
              </span>
            </div>
            <h2 className="text-base font-bold text-portal-text">
              Set-wise Practice
            </h2>
            <p className="text-xs text-portal-secondary leading-relaxed max-w-md pr-8">
              Full past-year board papers and timed mock exams with realistic scoring.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-portal-brand">
            <span>Browse board sets</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>

        <button
          type="button"
          onClick={onSelectSubjectPractice}
          className="relative isolate overflow-hidden text-left bg-portal-surface border border-portal-border border-l-2 border-l-portal-accent rounded-none p-5 hover:bg-portal-inset hover:border-portal-accent/50 transition-colors group cursor-pointer flex flex-col justify-between gap-4"
        >
          <ExamBackdrop image={examImage} />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-portal-accent bg-portal-accent/10 border border-portal-accent/25 px-1.5 py-0.5 rounded-sm">
                Targeted Study
              </span>
              <span className="text-[11px] text-portal-muted">
                Chapter by chapter
              </span>
            </div>
            <h2 className="text-base font-bold text-portal-text">
              Subject-wise Practice
            </h2>
            <p className="text-xs text-portal-secondary leading-relaxed max-w-md pr-8">
              Drill specific subjects and topics with instant explanations in Tutor mode.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-portal-accent">
            <span>Open subject rooms</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </button>
      </section>

      {showProgress && (
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Accuracy Trend Chart */}
          <div className="lg:col-span-3 bg-portal-surface border border-portal-border rounded-none p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold text-portal-text flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-portal-brand" />
                  Accuracy Trend
                </h3>
                <p className="text-[11px] text-portal-muted mt-0.5">
                  {chartData.length >= 2
                    ? `Last ${chartData.length} completed attempts`
                    : "Unlocks after 2 completed papers"}
                </p>
              </div>
              {totalAttempts > 0 && (
                <span className="text-xs font-mono font-semibold text-portal-brand tabular-nums">
                  Avg {averageCorrectPct}%
                </span>
              )}
            </div>

            {chartPoints.length >= 2 ? (
              <div className="w-full overflow-hidden">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full h-44"
                  role="img"
                  aria-label={`Accuracy trend across ${chartPoints.length} attempts`}
                >
                  <defs>
                    <linearGradient id="dashAccuracyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--portal-brand)" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="var(--portal-brand)" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {[0, 25, 50, 75, 100].map(tick => {
                    const y = padTop + plotH - (tick / 100) * plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={padX}
                          y1={y}
                          x2={chartWidth - padX}
                          y2={y}
                          stroke="var(--portal-border)"
                          strokeWidth="1"
                          strokeDasharray={tick === 0 ? undefined : "3 3"}
                        />
                        <text
                          x={padX - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="var(--portal-muted)"
                          fontSize="10"
                          fontFamily="ui-monospace, monospace"
                        >
                          {tick}%
                        </text>
                      </g>
                    );
                  })}

                  <path d={areaPath} fill="url(#dashAccuracyFill)" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--portal-brand)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />

                  {chartPoints.map((pt, idx) => (
                    <g key={idx}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="4"
                        fill="var(--portal-surface)"
                        stroke="var(--portal-brand)"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 10}
                        textAnchor="middle"
                        fill="var(--portal-text)"
                        fontSize="10"
                        fontWeight="600"
                        fontFamily="ui-monospace, monospace"
                      >
                        {pt.pct}%
                      </text>
                      <text
                        x={pt.x}
                        y={chartHeight - 10}
                        textAnchor="middle"
                        fill="var(--portal-muted)"
                        fontSize="9.5"
                      >
                        {pt.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            ) : (
              <div className="flex-1 min-h-40 rounded-lg border border-dashed border-portal-border bg-portal-inset/50 flex flex-col items-center justify-center text-center px-4 py-6">
                <TrendingUp className="w-6 h-6 text-portal-muted mb-2" />
                <p className="text-xs font-semibold text-portal-secondary">
                  No trend data yet
                </p>
                <p className="text-[11px] text-portal-muted mt-1 max-w-xs">
                  Finish at least two practice papers for {currentExamLabel} to chart your accuracy progress.
                </p>
              </div>
            )}
          </div>

          {/* Recent Attempts */}
          <div className="lg:col-span-2 bg-portal-surface border border-portal-border rounded-none p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-bold text-portal-text">Recent Attempts</h3>
              {onViewHistory && (
                <button
                  type="button"
                  onClick={onViewHistory}
                  className="text-[11px] font-semibold text-portal-brand hover:underline cursor-pointer flex items-center gap-0.5"
                >
                  <span>View all</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {recentAttempts.length > 0 ? (
              <ul className="divide-y divide-portal-border flex-1">
                {recentAttempts.map((attempt, idx) => {
                  const set = allSets.find(s => s.id === attempt.setId);
                  const pct = getAccuracyPct(attempt);
                  const title = attempt.title || set?.title || "Practice Session";
                  const badgeStyle =
                    pct >= 70
                      ? "bg-portal-brand/10 text-portal-brand border-portal-brand/25"
                      : pct >= 50
                      ? "bg-portal-accent/10 text-portal-accent border-portal-accent/25"
                      : "bg-portal-danger/10 text-portal-danger border-portal-danger/25";

                  return (
                    <li key={`${attempt.examAttemptId || attempt.setId}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => {
                          if (attempt.examAttemptId) onReviewTimedExam(attempt.examAttemptId);
                          else if (set) onSelectSet(set.id);
                          else if (onViewHistory) onViewHistory();
                        }}
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-portal-hover/50 -mx-2 px-2 rounded-md transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-portal-text truncate">
                            {title}
                          </p>
                          <p className="text-[11px] text-portal-muted mt-0.5">
                            {formatShortDate(attempt.completedAt)} ·{" "}
                            {attempt.mode === "timed" ? "Timed" : "Tutor"}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border tabular-nums shrink-0 ${badgeStyle}`}
                        >
                          {pct}%
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex-1 min-h-40 rounded-lg border border-dashed border-portal-border bg-portal-inset/50 flex flex-col items-center justify-center text-center px-4 py-6">
                <ClipboardList className="w-6 h-6 text-portal-muted mb-2" />
                <p className="text-xs font-semibold text-portal-secondary">
                  No attempts yet
                </p>
                <p className="text-[11px] text-portal-muted mt-1">
                  Your completed papers will appear here.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Practice papers */}
      <section className="bg-portal-surface border border-portal-border rounded-none overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-portal-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-portal-text tracking-tight">
              {cmsContent?.dashboardLabels?.arenaTitle || "Practice MCQ Arena"}
            </h3>
            <p className="text-xs text-portal-muted mt-0.5">
              {cmsContent?.dashboardLabels?.arenaSubtitle ||
                "Select a paper below to start timed or tutor practice."}
            </p>
          </div>

          {/* Clean Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter practice papers"
            className="flex items-center gap-1 bg-portal-inset p-1 rounded-lg border border-portal-border flex-wrap"
          >
            {filterTabs.map(tab => {
              const active = paperFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setPaperFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? "bg-portal-surface text-portal-text border border-portal-border shadow-xs"
                      : "text-portal-muted hover:text-portal-text border border-transparent"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] font-mono tabular-nums text-portal-muted">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {filteredSets.length > 0 ? (
          <ul className="divide-y divide-portal-border">
            {filteredSets.map(set => {
              const stats = showProgress && setStatsMap.get(set.id);
              const unlocked = canOpenPaper(set, userProfile);
              const qCount = set.questionCount ?? set.questions.length;
              const isPastPaper = set.type === "past-year";

              return (
                <li key={set.id}>
                  <button
                    type="button"
                    disabled={qCount === 0}
                    onClick={() => onSelectSet(set.id)}
                    className="w-full px-4 sm:px-5 py-3.5 text-left hover:bg-portal-hover/50 transition-colors cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-portal-inset border border-portal-border flex items-center justify-center shrink-0 text-portal-muted group-hover:text-portal-brand group-hover:border-portal-brand/30 transition-colors">
                        {isPastPaper ? (
                          <FileText className="w-4 h-4" />
                        ) : (
                          <ClipboardList className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-portal-text group-hover:text-portal-brand transition-colors truncate">
                            {set.title}
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-sm bg-portal-inset text-portal-muted border border-portal-border">
                            {isPastPaper ? "Past Paper" : "Mock Test"}
                          </span>
                        </div>
                        <p className="text-[11px] text-portal-muted mt-0.5 tabular-nums">
                          {qCount === 0 ? "Unavailable" : `${qCount} questions`} · {set.durationMinutes} min
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-12 sm:pl-0 shrink-0">
                      {stats ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-portal-brand bg-portal-brand/10 border border-portal-brand/25 px-2 py-0.5 rounded-md tabular-nums">
                          <CheckCircle2 className="w-3 h-3" />
                          {stats.bestPct}%
                        </span>
                      ) : (
                        <span className="text-[11px] text-portal-muted px-2 py-0.5">
                          {showProgress ? "Not started" : ""}
                        </span>
                      )}

                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                          set.isFree
                            ? "bg-portal-brand/10 text-portal-brand border-portal-brand/25"
                            : "bg-portal-accent/10 text-portal-accent border-portal-accent/25"
                        }`}
                      >
                        {set.isFree ? "Free" : unlocked ? "Unlocked" : `Rs ${set.price}`}
                      </span>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-portal-secondary group-hover:text-portal-brand transition-colors min-w-[64px] justify-end">
                        <span>{qCount === 0 ? "—" : !unlocked ? "Unlock" : stats ? "Retake" : "Start"}</span>
                        <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="text-center py-12 px-4 text-portal-muted">
            <AlertCircle className="w-8 h-8 text-portal-muted mx-auto mb-2" />
            <p className="text-sm font-semibold text-portal-secondary">
              No question papers found
            </p>
            <p className="text-xs text-portal-muted max-w-sm mx-auto mt-1">
              {paperFilter !== "all"
                ? "Try switching the filter tab above to see other available papers."
                : "There are no practice papers available for the selected exam or province right now."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
