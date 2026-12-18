/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Trophy, 
  Clock, 
  CheckCircle, 
  ChevronRight, 
  Flame, 
  TrendingUp, 
  Calendar,
  AlertCircle,
  Award,
  Zap,
  MapPin
} from "lucide-react";
import { UserProgress, QuestionSet, CMSContent, Exam } from "../types";
import ExamImage from "./ExamImage";

interface DashboardViewProps {
  targetExam: string;
  progressList: UserProgress[];
  allSets: QuestionSet[];
  onSelectExamPage: () => void;
  onSelectSet: (setId: string) => void;
  cmsContent: CMSContent;
  onSelectSubjectPractice?: () => void;
  dbExams?: Exam[];
}

export default function DashboardView({
  targetExam,
  progressList,
  allSets,
  onSelectExamPage,
  onSelectSet,
  cmsContent,
  onSelectSubjectPractice,
  dbExams = []
}: DashboardViewProps) {
  const [selectedProvince, setSelectedProvince] = useState<string>("central");
  const examImage = dbExams.find(exam => (exam.slug || exam.code) === targetExam || String(exam.id) === targetExam)?.image;

  // Filter progress and sets for the selected target exam and province if applicable
  const examSets = allSets.filter(s => {
    if (s.examType !== targetExam) return false;
    if (targetExam === "loksewa") {
      return s.province === selectedProvince;
    }
    return true;
  });

  const examProgress = progressList.filter(p => {
    if (p.examAttemptId) return p.examType === targetExam && (targetExam !== "loksewa" || p.province === selectedProvince);
    const set = allSets.find(s => s.id === p.setId);
    if (set) return set.examType === targetExam && (targetExam !== "loksewa" || set.province === selectedProvince);
    return p.examType === targetExam;
  });

  // Calculate Metrics
  const totalAttempts = examProgress.length;
  
  const averageCorrectPct = totalAttempts > 0 
    ? Math.round(
        (examProgress.reduce((sum, p) => sum + (p.correctAnswersCount / p.totalQuestions), 0) / totalAttempts) * 100
      )
    : 0;

  const totalTimeSpentMinutes = Math.round(
    progressList.reduce((sum, p) => sum + p.timeSpentSeconds, 0) / 60
  );

  const bestScore = examProgress.length > 0
    ? Math.max(...examProgress.map(p => p.score))
    : 0;

  // Formatting target exam labels dynamically from DB if available
  const examLabels: { [key: string]: string } = {};
  if (dbExams && dbExams.length > 0) {
    dbExams.forEach(exam => {
      examLabels[exam.slug || exam.code] = exam.name;
    });
  } else {
    examLabels["mec-ug"] = "MEC-UG Undergraduate";
    examLabels["mec-pg"] = "MEC-PG Postgraduate";
    examLabels["nmcle"] = "NMCLE Licensing Board";
    examLabels["ku-mcq"] = "Kathmandu University Entrance";
    examLabels["loksewa"] = "Loksewa Medical Officer";
  }

  // Setup sample data for a beautiful premium custom SVG performance line chart
  const performanceHistory = examProgress.slice(-6).map((p, idx) => {
    const set = allSets.find(s => s.id === p.setId);
    const title = (p.title || set?.title)?.replace(/\b(Questions|Practice)\b/g, "").trim();
    return {
      label: title && title.length > 15 ? `${title.slice(0, 15)}…` : title || `Test ${idx + 1}`,
      score: p.score,
      pct: Math.round((p.correctAnswersCount / p.totalQuestions) * 100)
    };
  });

  // Default values if no progress yet
  const dummyHistory = [
    { label: "Intro Mock", score: 40, pct: 50 },
    { label: "Diagnostics", score: 60, pct: 65 },
    { label: "Quick Check", score: 55, pct: 60 },
    { label: "Topic Practice", score: 75, pct: 80 }
  ];

  const activeChartData = performanceHistory.length > 1 ? performanceHistory : dummyHistory;

  // SVG parameters
  const chartHeight = 160;
  const chartWidth = 500;
  const padding = 30;
  const points = activeChartData.map((d, idx) => {
    const x = padding + (idx * (chartWidth - padding * 2)) / (activeChartData.length - 1);
    const y = chartHeight - padding - (d.pct * (chartHeight - padding * 2)) / 100;
    return { x, y, label: d.label, pct: d.pct };
  });

  // Polyline points string
  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(" ");

  return (
    <div className="portal-page space-y-6 text-portal-text">
      
      {/* Target Exam Greeting Header */}
      {targetExam === "loksewa" ? (
        <div className="bg-portal-surface p-6 rounded-2xl border border-portal-border shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <span className="text-portal-brand font-semibold text-xs tracking-wider uppercase block mb-1">
                Loksewa Medical Exam Prep
              </span>
              <h2 className="text-2xl font-bold text-portal-text tracking-tight flex items-center gap-2">
                <ExamImage
                  image={examImage}
                  className="size-10 shrink-0 rounded-lg object-cover"
                  fallback={<MapPin className="w-5 h-5 text-portal-brand" />}
                />
                Select Province / Arena
              </h2>
              <p className="text-portal-muted text-sm mt-1">
                {cmsContent?.dashboardLabels?.arenaSelectSubtitle || "Choose a specific Nepalese province or central public service commission to access localized question sets."}
              </p>
            </div>
          </div>

          {/* Province Buttons Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {[
              { id: "central", label: "Central Loksewa" },
              { id: "koshi", label: "Koshi Province" },
              { id: "bagmati", label: "Bagmati Province" },
              { id: "madesh", label: "Madhesh Province" },
              { id: "gandaki", label: "Gandaki Province" },
              { id: "lumbini", label: "Lumbini Province" },
              { id: "karnali", label: "Karnali Province" },
              { id: "sudurpaschim", label: "Sudurpaschim Province" }
            ].map((prov) => {
              const isSelected = selectedProvince === prov.id;
              return (
                <button
                  key={prov.id}
                  onClick={() => setSelectedProvince(prov.id)}
                  className={`min-h-10 py-2 px-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                    isSelected
                      ? "bg-portal-brand/15 text-portal-brand border-portal-brand/50 shadow-md shadow-emerald-500/5"
                      : "bg-portal-inset text-portal-muted border-portal-border hover:border-portal-border hover:text-portal-text"
                  }`}
                >
                  {prov.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-portal-surface p-6 rounded-2xl border border-portal-border shadow-sm">
          <div>
            <span className="text-portal-brand font-semibold text-xs tracking-wider uppercase block mb-1">
              {cmsContent?.dashboardLabels?.preparingFor || "Currently Preparing For"}
            </span>
            <h2 className="flex items-center gap-3 text-2xl font-bold text-portal-text tracking-tight">
              <ExamImage image={examImage} className="size-10 shrink-0 rounded-lg object-cover" />
              {examLabels[targetExam] || targetExam.toUpperCase()}
            </h2>
            <p className="text-portal-secondary text-sm mt-1">
              {examSets.length} {cmsContent?.dashboardLabels?.papersAvailable || "sets of previous board papers and new mock modules available."}
            </p>
          </div>
        </div>
      )}

      {/* Practice Method Choice Rooms */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Set-wise Practice Card */}
        <div 
          onClick={onSelectExamPage}
          className="relative overflow-hidden bg-portal-surface border border-portal-border p-6 rounded-2xl shadow-sm hover:border-portal-brand/50 hover:bg-portal-inset transition-colors group cursor-pointer flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="w-10 h-10 bg-portal-brand/10 rounded-lg flex items-center justify-center transition-colors">
              <Clock className="w-5 h-5 text-portal-brand" />
            </div>
            <div>
              <h3 className="text-base font-bold text-portal-text transition-colors">
                Set-wise Practice
              </h3>
              <p className="text-xs text-portal-secondary mt-1 leading-relaxed">
                Practice Past year questions sets. Self assessment with meticulously prepared mock exam sets.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-portal-secondary group-hover:text-portal-brand font-semibold mt-6 transition-colors self-start">
            <span>Explore Board Sets</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>

        {/* Subject-wise Practice Card */}
        <div 
          onClick={onSelectSubjectPractice}
          className="relative overflow-hidden bg-portal-surface border border-portal-border p-6 rounded-2xl shadow-sm hover:border-portal-brand/50 hover:bg-portal-inset transition-colors group cursor-pointer flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="w-10 h-10 bg-portal-brand/10 rounded-lg flex items-center justify-center transition-colors">
              <Trophy className="w-5 h-5 text-portal-brand" />
            </div>
            <div>
              <h3 className="text-base font-bold text-portal-text transition-colors">
                Subject-wise Practice
              </h3>
              <p className="text-xs text-portal-secondary mt-1 leading-relaxed">
                Perfect for boosting score by covering all areas of syllabus and mastering concepts chapter by chapter.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-portal-secondary group-hover:text-portal-brand font-semibold mt-6 transition-colors self-start">
            <span>Enter Subject Rooms</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>

      {/* Available MCQ Papers Direct Practice Grid */}
      <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-4 shadow-sm">
        <div>
          <h4 className="font-bold text-portal-text text-base tracking-tight flex items-center gap-2">
            <Zap className="w-4 h-4 text-portal-brand" />
            {cmsContent?.dashboardLabels?.arenaTitle || "Practice MCQ Arena"}
          </h4>
          <p className="text-xs text-portal-secondary">{cmsContent?.dashboardLabels?.arenaSubtitle || "Select any of the curated question papers below to begin simulating with active timer constraints."}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {examSets.length > 0 ? (
            examSets.map((set) => (
              <div 
                key={set.id}
                onClick={() => onSelectSet(set.id)}
                className="p-5 bg-portal-inset rounded-xl hover:bg-portal-brand/5 border border-portal-border hover:border-portal-brand/50 transition-colors cursor-pointer group flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-xs font-semibold bg-portal-inset text-portal-secondary px-2 py-0.5 rounded border border-portal-border">
                      {set.type === "past-year" ? "🏆 Board Past Paper" : "🔬 Premium Mock"}
                    </span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                      set.isFree ? "bg-portal-brand/10 text-portal-brand border border-portal-brand/25" : "bg-portal-accent/10 text-portal-accent border border-portal-accent/25"
                    }`}>
                      {set.isFree ? "FREE" : `Rs ${set.price}`}
                    </span>
                  </div>
                  <h5 className="text-sm font-bold text-portal-text group-hover:text-portal-brand transition-colors mt-2.5 leading-snug">
                    {set.title}
                  </h5>
                  <p className="text-xs text-portal-secondary mt-1 line-clamp-1">
                    {set.durationMinutes} Minutes allocation • Nepalese Boards level structure
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-portal-border text-xs">
                  <span className="text-portal-muted font-mono font-bold">
                    {set.questionCount ?? set.questions.length} Medical Questions
                  </span>
                  <span className="text-portal-brand font-bold group-hover:underline flex items-center gap-1">
                    Launch Paper <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full text-center py-12 text-portal-muted bg-portal-inset rounded-xl border border-dashed border-portal-border">
              <AlertCircle className="w-10 h-10 text-portal-muted mx-auto mb-2" />
              <p className="font-semibold text-portal-muted">No question papers found</p>
              <p className="text-xs text-portal-muted max-w-sm mx-auto mt-1">There are no practice papers available for the selected target exam or province at this moment.</p>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
