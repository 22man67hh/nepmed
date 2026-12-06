import React, { useMemo, useState, useEffect } from "react";
import { 
  Trophy, 
  Medal, 
  Search, 
  TrendingUp, 
  Target, 
  Award, 
  Zap, 
  Sparkles,
  MapPin,
  ChevronRight,
  User,
  History
} from "lucide-react";
import { UserProfile, UserProgress, CMSContent } from "../types";

interface LeaderboardViewProps {
  userProfile: UserProfile;
  progressList: UserProgress[];
  onNavigateToDashboard: () => void;
  cmsContent: CMSContent;
}

interface LeaderboardEntry {
  rank?: number;
  name: string;
  avatarUrl: string;
  totalCorrect: number;
  testsCompleted: number;
  accuracy: number;
  isCurrentUser?: boolean;
  city: string;
}

export default function LeaderboardView({
  userProfile,
  progressList,
  onNavigateToDashboard,
  cmsContent
}: LeaderboardViewProps) {
  // No mock data allowed, strictly DB-driven.
  const [realCompetitors, setRealCompetitors] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch actual leaderboard data from the backend
  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        const token = localStorage.getItem("nepmed_auth_token");
        const headers: HeadersInit = { "Accept": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const response = await fetch("/api/leaderboard", { headers });
        if (response.ok) {
          const json = await response.json();
          // Map backend data to LeaderboardEntry format
          const mapped: LeaderboardEntry[] = json.data.map((user: any) => {
            const acc = user.total_attempted > 0 
              ? Math.round((Number(user.correct_answers) / Number(user.total_attempted)) * 100) 
              : 0;
            
            return {
              id: user.id,
              name: user.name,
              avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.name}`,
              totalCorrect: Number(user.correct_answers),
              testsCompleted: Number(user.total_attempted), // Show total questions attempted here
              accuracy: acc,
              city: "Nepal",
              isCurrentUser: userProfile.email === user.email // Highlight if it's the logged-in user
            };
          });
          setRealCompetitors(mapped);
        }
      } catch (err) {
        console.error("Failed to fetch leaderboard:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchLeaderboard();
  }, [userProfile.email]);

  const mergedLeaderboard = useMemo(() => {
    // Strictly DB driven - no fallback mock data
    return realCompetitors.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }, [realCompetitors]);

  // Extract top 3 for the podium
  const podium = useMemo(() => {
    const top3 = mergedLeaderboard.slice(0, 3);
    // Order as [2nd, 1st, 3rd] for classic visual podium placement
    const result: (LeaderboardEntry & { rank: number })[] = [];
    if (top3[1]) result.push(top3[1] as any);
    if (top3[0]) result.push(top3[0] as any);
    if (top3[2]) result.push(top3[2] as any);
    return result;
  }, [mergedLeaderboard]);

  const listEntries = useMemo(() => {
    return mergedLeaderboard.slice(3);
  }, [mergedLeaderboard]);

  const currentUserRankInfo = useMemo(() => {
    return mergedLeaderboard.find(e => e.isCurrentUser);
  }, [mergedLeaderboard]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-portal-accent"></div>
        <p className="text-portal-muted text-sm font-semibold animate-pulse">Syncing Leaderboard from DB...</p>
      </div>
    );
  }

  return (
    <div className="portal-page space-y-6 text-portal-text">
      
      {/* Header Banner */}
      <div className="bg-portal-surface bg-linear-to-r from-portal-surface to-portal-accent/10 p-6 rounded-2xl border border-portal-border shadow-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <span className="text-portal-accent font-semibold text-xs tracking-wider uppercase block mb-1">
            {cmsContent.leaderboardConfig?.subTitleTag || "National Medical Exam Standings"}
          </span>
          <h2 className="text-2xl font-bold text-portal-text tracking-tight flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-portal-accent" />
            {cmsContent.leaderboardConfig?.title || "Prep Leaderboard"}
          </h2>
          <p className="text-portal-muted text-sm mt-1">
            {cmsContent.leaderboardConfig?.subtitle || "See how your total correct MCQ counts stack up against Nepal's top licensing and entrance candidates."}
          </p>
        </div>
        <button
          onClick={onNavigateToDashboard}
          className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold text-xs px-4 py-2.5 rounded-xl border border-portal-border transition-colors cursor-pointer self-start sm:self-center"
        >
          Back to Dashboard
        </button>
      </div>

      {/* Podium Visualization */}
      <div className="grid grid-cols-3 gap-2 pt-3 items-end sm:gap-4">
        {podium.map((candidate) => {
          const isFirst = candidate.rank === 1;
          const isSecond = candidate.rank === 2;
          const isThird = candidate.rank === 3;

          return (
            <div 
              key={candidate.rank} 
              className="min-w-0 flex flex-col items-center text-center gap-3"
            >
              {/* Avatar Frame with Rank Crown */}
              <div className="relative">
                <img 
                  src={candidate.avatarUrl} 
                  alt={candidate.name} 
                  className={`w-14 h-14 sm:w-20 sm:h-20 rounded-full border bg-portal-surface object-cover ${
                    isFirst 
                      ? "border-portal-accent ring-4 ring-portal-accent/20"
                      : isSecond 
                        ? "border-portal-border ring-4 ring-portal-border"
                        : "border-portal-accent ring-4 ring-portal-accent/10"
                  } ${candidate.isCurrentUser ? "animate-pulse" : ""}`}
                />
                <span className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center font-black text-xs shadow-lg ${
                  isFirst 
                    ? "bg-accent-300 text-[#0f172a]"
                    : isSecond 
                      ? "bg-portal-inset text-portal-text border border-portal-control"
                      : "bg-accent-800 text-[#fff]"
                }`}>
                  {candidate.rank}
                </span>
              </div>

              {/* Podium Column Blocks */}
              <div className={`w-full rounded-xl border px-2 py-3 flex flex-col items-center justify-between gap-2 shadow-sm ${
                isFirst 
                  ? "bg-portal-surface bg-linear-to-b from-portal-accent/10 to-portal-surface border-portal-accent/30 min-h-36"
                  : isSecond 
                    ? "bg-portal-surface border-portal-border min-h-32"
                    : "bg-portal-inset border-portal-accent/20 min-h-28"
              }`}>
                <div className="min-w-0 w-full text-center">
                  <p className={`text-xs font-bold truncate ${candidate.isCurrentUser ? "text-portal-brand" : "text-portal-text"}`}>
                    {candidate.isCurrentUser ? "You" : candidate.name.split(" ")[1] || candidate.name}
                  </p>
                  <span className="text-xs text-portal-muted block truncate mt-0.5">{candidate.city}</span>
                </div>

                <div className="mt-2 text-center">
                  <p className="text-sm font-black text-portal-text">{candidate.totalCorrect}</p>
                  <p className="text-xs text-portal-muted">Correct MCQs</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Current User Floating Standing */}
      {currentUserRankInfo && (
        <div className="bg-portal-brand/10 border border-portal-brand/20 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-brand-700 text-[#fff] flex items-center justify-center font-black text-sm">
              #{currentUserRankInfo.rank}
            </div>
            <div>
              <h4 className="text-sm font-bold text-portal-text flex items-center gap-1.5">
                Your Current Simulation Standings
                <Sparkles className="w-3.5 h-3.5 text-portal-brand" />
              </h4>
              <p className="text-xs text-portal-secondary mt-0.5">
                You have correctly solved <strong className="text-portal-text">{currentUserRankInfo.totalCorrect} MCQs</strong> across <strong className="text-portal-text">{currentUserRankInfo.testsCompleted} sessions</strong>.
              </p>
            </div>
          </div>
          <div className="flex gap-4 items-center shrink-0">
            <div className="text-right">
              <span className="text-xs text-portal-muted">Avg Accuracy</span>
              <p className="text-base font-black text-portal-brand">{currentUserRankInfo.accuracy}%</p>
            </div>
            <button
              onClick={onNavigateToDashboard}
              className="portal-primary-button font-bold text-xs px-4 py-2 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              Solve More MCQs
            </button>
          </div>
        </div>
      )}

      {/* Leaderboard Competitor List Table */}
      <div className="bg-portal-surface border border-portal-border rounded-2xl overflow-hidden shadow-xl">
        <div className="px-4 sm:px-6 py-4 border-b border-portal-border bg-portal-inset flex justify-between items-center gap-2">
          <h3 className="font-bold text-portal-text text-sm flex items-center gap-2">
            <Medal className="w-4 h-4 text-portal-brand" />
            General Arena Standings
          </h3>
          <span className="text-xs text-portal-muted font-semibold">
            UPDATES LIVE
          </span>
        </div>

        <div className="divide-y divide-portal-border">
          {listEntries.map((candidate, idx) => (
            <div 
              key={candidate.rank} 
              className={`px-4 sm:px-6 py-3.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors ${
                candidate.isCurrentUser ? "bg-portal-brand/5 hover:bg-portal-brand/10" : "hover:bg-portal-hover"
              }`}
            >
              {/* Rank and Candidate Profile */}
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-6 text-xs font-mono font-bold text-portal-muted text-center">
                  #{candidate.rank}
                </span>
                <img 
                  src={candidate.avatarUrl} 
                  alt={candidate.name} 
                  className="w-8 h-8 shrink-0 rounded-full bg-portal-inset border border-portal-border object-cover"
                />
                <div className="min-w-0">
                  <p className={`text-xs font-bold truncate ${candidate.isCurrentUser ? "text-portal-brand" : "text-portal-text"}`}>
                    {candidate.name} {candidate.isCurrentUser && <span className="text-xs font-semibold text-portal-brand px-1.5 py-0.5 rounded ml-1">You</span>}
                  </p>
                  <p className="text-xs text-portal-muted flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-portal-muted" /> {candidate.city}
                  </p>
                </div>
              </div>

              {/* Statistics */}
              <div className="grid grid-cols-3 w-full gap-2 sm:flex sm:w-auto sm:items-center sm:gap-6 sm:shrink-0 sm:text-right">
                <div>
                  <p className="text-xs text-portal-muted">Attempted</p>
                  <p className="text-xs font-bold text-portal-secondary">{candidate.testsCompleted} Qs</p>
                </div>
                <div>
                  <p className="text-xs text-portal-muted">Accuracy</p>
                  <p className="text-xs font-bold text-portal-secondary">{candidate.accuracy}%</p>
                </div>
                <div>
                  <p className="text-xs text-portal-brand font-bold">{candidate.totalCorrect}</p>
                  <p className="text-xs text-portal-muted">Solved</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
