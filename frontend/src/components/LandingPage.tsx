/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { 
  QuestionSet,
  Exam
} from "../types";
import ExamImage from "./ExamImage";
import { landingOptionKeys, readLandingContent } from "../landingContent";
import type { PageObject } from "../pageContent";
// Hardcoded imports removed as per DB-only requirement
import { LeadershipCards } from "./LeadershipCards";
import { 
  Stethoscope, 
  BookOpen, 
  Award, 
  Clock, 
  CheckCircle2, 
  ChevronLeft,
  ChevronRight, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  Users, 
  Gift, 
  ArrowRight, 
  Search, 
  Filter, 
  BookMarked, 
  BarChart3, 
  BrainCircuit, 
  Flame, 
  HelpCircle, 
  Moon, 
  Sun, 
  Menu, 
  X, 
  Lock, 
  ExternalLink,
  Target,
  GraduationCap,
  Layers,
  Compass,
  FileCheck,
  FileText,
  Check,
  Star,
  ChevronDown,
  UserCheck,
  Share2,
  Play
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LandingPageProps {
  pageContent: PageObject;
  pageAvailable: boolean;
  pageLoading: boolean;
  onReload: () => Promise<void>;
  onLoginClick: () => void;
  onSignUpClick: () => void;
  allSets?: QuestionSet[];
  darkMode?: boolean;
  onToggleTheme?: () => void;
  dbExams?: Exam[];
  dbPackages?: any[];
  dbTeams?: any[];
  dbSubjects?: any[];
}

type Tab = 'home' | 'features' | 'exams' | 'question_banks' | 'pricing' | 'refer' | 'about' | 'exam_detail';

const featureIcons: Record<string, typeof Clock> = {
  clock: Clock,
  braincircuit: BrainCircuit,
  bookopen: BookOpen,
  zap: Zap,
  barchart3: BarChart3,
  users: Users
};

function matchesExam(set: QuestionSet, exam: Exam) {
  if (set.exam_id != null) return String(set.exam_id) === String(exam.id);
  const examType = set.examType.toLowerCase();
  return [exam.id, exam.slug, exam.code].some(key =>
    key != null && String(key).toLowerCase() === examType
  );
}

export default function LandingPage({
  pageContent,
  pageAvailable,
  pageLoading,
  onReload,
  onLoginClick,
  onSignUpClick,
  allSets = [],
  darkMode: externalDarkMode,
  onToggleTheme: externalToggleTheme,
  dbExams = [],
  dbPackages = [],
  dbTeams = [],
  dbSubjects = []
}: LandingPageProps) {
  // Theme state persistence in localStorage
  const [internalDarkMode, setInternalDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("nepmed_theme");
    if (saved !== null) {
      return saved === "dark";
    }
    return true;
  });

  const isDark = externalDarkMode !== undefined ? externalDarkMode : internalDarkMode;

  const toggleTheme = () => {
    if (externalToggleTheme) {
      externalToggleTheme();
    } else {
      setInternalDarkMode(prev => {
        const next = !prev;
        localStorage.setItem("nepmed_theme", next ? "dark" : "light");
        return next;
      });
    }
  };

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [filterExam, setFilterExam] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>("faq-1");
  const [openPolicy, setOpenPolicy] = useState<"privacy" | "terms" | null>(null);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);

  // Interactive Hero Exam Simulator State
  const [heroSelectedOption, setHeroSelectedOption] = useState<number | null>(null);
  const [heroSubmitted, setHeroSubmitted] = useState<boolean>(false);
  const [heroTimerSeconds, setHeroTimerSeconds] = useState<number>(10784); // 02:59:44 live countdown

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroTimerSeconds(prev => (prev > 0 ? prev - 1 : 10800));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatHeroTimer = (seconds: number) => {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const content = useMemo(() => readLandingContent(pageContent), [pageContent]);
  const brandName = content.brandName;
  const testimonialsList = content.testimonials;
  const faqsList = content.faqs;
  const heroHighlightIndex = content.heroHighlight ? content.heroTitle.indexOf(content.heroHighlight) : -1;

  useEffect(() => {
    if (testimonialsList.length < 2) return;
    const timer = setInterval(() => {
      setActiveTestimonialIdx((prev) => (prev + 1) % testimonialsList.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [testimonialsList.length]);

  const targetExams = useMemo(() => dbExams.filter(exam => exam.status !== "inactive").map(exam => ({
    ...exam, id: String(exam.id)
  })), [dbExams]);
  const activeTeam = dbTeams.filter(member => member.status !== "inactive");
  const leadership = activeTeam.filter(member => member.type === "core").map(member => ({
    ...member,
    role: member.designation || member.role || "",
    avatar: member.image || member.avatarUrl || "",
    institution: member.hospital || member.institution || ""
  }));
  const editors = activeTeam.filter(member => member.type === "chief_editor");
  const advisors = activeTeam.filter(member => member.type === "special_thanks");

  // Derived question sets directly from DB
  const questionSetsPool = useMemo(() => {
    return allSets || [];
  }, [allSets]);

  // Filtered question sets
  const filteredSets = useMemo(() => {
    return questionSetsPool.filter(set => {
      const targetConfig = targetExams.find(e => e.id === filterExam);
      const matchesTarget = filterExam === 'all' || (targetConfig && matchesExam(set, targetConfig));
      const matchesSearch = !searchQuery || 
        set.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        (set.subcategory && set.subcategory.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (set.yearOrDate && set.yearOrDate.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesTarget && matchesSearch;
    });
  }, [questionSetsPool, filterExam, searchQuery, targetExams]);

  const selectedExamMeta = useMemo(() => {
    return targetExams.find(exam => exam.id === selectedExamId || exam.slug === selectedExamId) || targetExams[0];
  }, [targetExams, selectedExamId]);

  const handleOpenExamDetail = (examId: string) => {
    setSelectedExamId(examId);
    setActiveTab('exam_detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { id: 'features', label: content.navFeatures },
    { id: 'exams', label: content.navExams },
    { id: 'question_banks', label: content.navQuestionBanks },
    { id: 'pricing', label: content.navPricing },
    { id: 'refer', label: content.navReferral },
    { id: 'about', label: content.navAbout }
  ].filter(link => link.label);

  return (
    <div data-theme={isDark ? "dark" : "light"} className={`public-landing min-h-screen font-sans transition-colors duration-200 ${isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* 1. TOP STICKY NAVBAR */}
      <header className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors duration-200 ${
        isDark 
          ? 'bg-slate-950/85 border-slate-800/80 text-white' 
          : 'bg-white/90 border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 flex items-center justify-between gap-3 py-2">
          
          {/* Brand Logo */}
          <button 
            onClick={() => { setActiveTab('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            aria-label={brandName || "Home"}
            className="group flex min-w-0 items-center gap-2.5 text-left"
          >
            <div className="w-10 h-10 shrink-0 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Stethoscope className="w-6 h-6 text-slate-900" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="break-words font-extrabold text-lg sm:text-xl tracking-tight leading-tight">
                  {brandName.toLowerCase() === "prepzaa" ? (
                    <>
                      <span className={isDark ? "text-white" : "text-slate-900"}>Prep</span>
                      <span className="text-emerald-500">Zaa</span>
                    </>
                  ) : (
                    <span className={isDark ? "text-white" : "text-slate-900"}>{brandName}</span>
                  )}
                </span>
              </div>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex flex-wrap items-center justify-center gap-1">
            {navLinks.map(link => {
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => {
                    setActiveTab(link.id as Tab);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-3.5 py-2 text-sm font-semibold rounded-lg transition-colors ${
                    isActive 
                      ? isDark 
                        ? 'bg-slate-800 text-emerald-400' 
                        : 'bg-emerald-50 text-emerald-700 shadow-sm'
                      : isDark
                        ? 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                        : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Right Header Controls: Theme Switcher, Log In, Sign Up */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Theme Toggle Button (Persists across navigation) */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className={`p-2 rounded-xl border transition-all ${
                isDark 
                  ? 'bg-slate-900 border-slate-800 text-amber-400 hover:bg-slate-800' 
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100 shadow-sm'
              }`}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Log In Button */}
            <button
              onClick={onLoginClick}
              className={`hidden sm:inline-flex max-w-40 px-3.5 sm:px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                isDark
                  ? 'border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800 hover:text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 hover:text-slate-950 shadow-sm'
              }`}
            >
              {content.headerLoginButton || "Log In"}
            </button>

            {/* Sign Up CTA Button */}
            <button
              onClick={onSignUpClick}
              className="hidden sm:inline-flex max-w-40 px-4 sm:px-5 py-2 rounded-xl text-sm font-bold bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-slate-950 hover:from-emerald-400 hover:to-teal-400 shadow-md shadow-emerald-500/25 transition-all transform hover:-translate-y-0.5"
            >
              {content.headerSignupButton || "Sign Up"}
            </button>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
              className={`p-2 xl:hidden rounded-xl border ${
                isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className={`xl:hidden border-b px-4 py-3 space-y-1 ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200 shadow-lg'
              }`}
            >
              {navLinks.map(link => (
                <button
                  key={link.id}
                  onClick={() => {
                    setActiveTab(link.id as Tab);
                    setMobileMenuOpen(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
                    activeTab === link.id
                      ? isDark ? 'bg-slate-800 text-emerald-400' : 'bg-emerald-50 text-emerald-700'
                      : isDark ? 'text-slate-300 hover:bg-slate-900' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </button>
              ))}
              <div className="pt-2 flex gap-2">
                <button 
                  onClick={() => { setMobileMenuOpen(false); onLoginClick(); }}
                  className={`flex-1 py-2 text-center text-sm font-bold rounded-lg border ${
                    isDark ? 'border-slate-700 bg-slate-900 text-slate-200' : 'border-slate-300 bg-white text-slate-800'
                  }`}
                >
                  {content.headerLoginButton || "Log In"}
                </button>
                <button 
                  onClick={() => { setMobileMenuOpen(false); onSignUpClick(); }}
                  className="flex-1 py-2 text-center text-sm font-bold rounded-lg bg-emerald-500 text-slate-950"
                >
                  {content.headerSignupButton || "Sign Up"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* 2. FULL WIDTH HERO SECTION (TAB: HOME) */}
      {pageAvailable && activeTab === 'home' && (
        <section className={`w-full border-b transition-colors relative overflow-hidden ${
          isDark 
            ? 'bg-[#090d16] border-slate-800 text-slate-100' 
            : 'bg-slate-50 border-slate-200 text-slate-900'
        }`}>
          {/* Subtle Tech Dot-Grid Background & Soft Brand Glow */}
          <div 
            className="absolute inset-0 pointer-events-none opacity-20"
            style={{
              backgroundImage: isDark
                ? 'radial-gradient(#14b8a6 1px, transparent 1px)'
                : 'radial-gradient(#0f766e 1px, transparent 1px)',
              backgroundSize: '24px 24px'
            }}
          />
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-brand-700/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: Headlines, Subtitle, CTAs & Micro Trust */}
              <div className="min-w-0 lg:col-span-7 space-y-6 text-left">
                {/* Eyebrow Pill */}
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-wide ${
                  isDark
                    ? 'bg-teal-950/80 border border-teal-800/80 text-teal-300'
                    : 'bg-teal-50 border border-teal-200 text-teal-800'
                }`}>
                  <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                  <span>{content.heroEyebrow}</span>
                </div>

                {/* Hero Title */}
                <h1 className={`text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight font-display ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}>
                  {heroHighlightIndex === -1 ? content.heroTitle : (
                    <>
                      {content.heroTitle.slice(0, heroHighlightIndex)}
                      <span className={isDark ? 'text-teal-400' : 'text-teal-700'}>{content.heroHighlight}</span>
                      {content.heroTitle.slice(heroHighlightIndex + content.heroHighlight.length)}
                    </>
                  )}
                </h1>

                {/* Subtitle */}
                <p className={`text-base sm:text-lg leading-relaxed max-w-xl font-normal ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}>
                  {content.heroDescription}
                </p>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    onClick={onSignUpClick}
                    className="px-6 py-3.5 rounded-lg font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm flex items-center justify-center gap-2 text-sm sm:text-base transition-all active:scale-[0.98]"
                  >
                    <span>{content.heroPrimaryButton}</span>
                    <ArrowRight className="w-4 h-4 text-white" />
                  </button>

                  <button
                    onClick={() => { setActiveTab('exams'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className={`px-5 py-3.5 rounded-lg font-semibold border flex items-center justify-center gap-2 text-sm sm:text-base transition-all active:scale-[0.98] ${
                      isDark
                        ? 'border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200'
                        : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800 shadow-xs'
                    }`}
                  >
                    <BookOpen className={`w-4 h-4 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                    <span>{content.heroSecondaryButton}</span>
                  </button>
                </div>

                {/* Micro Trust Bullets */}
                <div className={`pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                    <span>{content.freeTrialLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                    <span>{content.officialQuestionsLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                    <span>{content.noCardLabel}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Interactive Exam Simulation Card */}
              <div className="min-w-0 lg:col-span-5 relative">
                {/* Floating Micro-Badge Top Right */}
                <div className={`absolute -top-3 -right-2 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-lg backdrop-blur-md z-20 ${
                  isDark
                    ? 'bg-slate-900/95 border border-amber-500/30 text-amber-300'
                    : 'bg-white border border-amber-200 text-amber-800'
                }`}>
                  <Flame className={`w-3.5 h-3.5 ${isDark ? 'text-amber-400 fill-amber-400' : 'text-amber-600 fill-amber-600'}`} />
                  <span>{content.studyStreakLabel}</span>
                </div>

                {/* Main Simulator Card */}
                <div className={`relative rounded-xl border p-5 sm:p-6 shadow-xl space-y-4 text-left transition-all ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-100 hover:border-teal-500/40'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-teal-400 shadow-md'
                }`}>
                  {/* Simulator Header */}
                  <div className={`flex items-center justify-between border-b pb-3 ${
                    isDark ? 'border-slate-800' : 'border-slate-100'
                  }`}>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${
                          isDark ? 'text-teal-400' : 'text-teal-700'
                        }`}>
                          {content.demoExam}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium border ${
                          isDark
                            ? 'bg-teal-950 text-teal-300 border-teal-800/60'
                            : 'bg-teal-50 text-teal-800 border-teal-200'
                        }`}>
                          {content.demoTopic}
                        </span>
                      </div>
                      <div className={`text-xs font-medium ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}>
                        {content.demoProgress}
                      </div>
                    </div>

                    {/* Live Exam Countdown Timer */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums border ${
                      isDark
                        ? 'bg-slate-800 border-slate-700 text-slate-200'
                        : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}>
                      <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                      <span>{formatHeroTimer(heroTimerSeconds)}</span>
                    </div>
                  </div>

                  {/* Question Vignette */}
                  <div className="space-y-2">
                    <p className={`text-xs sm:text-sm font-medium leading-relaxed ${
                      isDark ? 'text-slate-100' : 'text-slate-900'
                    }`}>
                      {content.demoQuestion}
                    </p>
                  </div>

                  {/* Options (Interactive!) */}
                  <div className="space-y-2">
                    {landingOptionKeys.map((key, index) => {
                      const isSelected = heroSelectedOption === index;
                      const isCorrect = index === content.demoCorrectOption;

                      let btnStyle = isDark
                        ? "border-slate-800 bg-slate-950 hover:bg-slate-800/80 text-slate-200 hover:border-slate-700"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 hover:border-slate-300";
                      let badgeStyle = isDark
                        ? "bg-slate-800 text-slate-300 border-slate-700"
                        : "bg-white text-slate-700 border-slate-200";

                      if (heroSubmitted) {
                        if (isCorrect) {
                          btnStyle = isDark
                            ? "border-emerald-500 bg-emerald-950/70 text-emerald-200 shadow-sm"
                            : "border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold shadow-xs";
                          badgeStyle = isDark
                            ? "bg-emerald-500 text-slate-950 font-bold"
                            : "bg-emerald-600 text-white font-bold";
                        } else if (isSelected) {
                          btnStyle = isDark
                            ? "border-red-500 bg-red-950/70 text-red-200"
                            : "border-red-500 bg-red-50 text-red-950 font-semibold";
                          badgeStyle = isDark
                            ? "bg-red-500 text-white font-bold"
                            : "bg-red-600 text-white font-bold";
                        } else {
                          btnStyle = isDark
                            ? "border-slate-800/60 bg-slate-950/40 text-slate-500 opacity-60"
                            : "border-slate-200 bg-slate-50/50 text-slate-400 opacity-60";
                          badgeStyle = isDark
                            ? "bg-slate-900 text-slate-600 border-slate-800"
                            : "bg-slate-100 text-slate-400 border-slate-200";
                        }
                      } else if (isSelected) {
                        btnStyle = isDark
                          ? "border-teal-500 bg-teal-950/60 text-teal-200 ring-1 ring-teal-500"
                          : "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-600 font-semibold";
                        badgeStyle = isDark
                          ? "bg-teal-500 text-slate-950 font-bold"
                          : "bg-teal-700 text-white font-bold";
                      }

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setHeroSelectedOption(index);
                            setHeroSubmitted(true);
                          }}
                          className={`w-full p-2.5 sm:p-3 rounded-lg border text-left text-xs sm:text-sm font-medium transition-all flex items-center justify-between gap-3 ${btnStyle}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className={`w-6 h-6 rounded-md border flex items-center justify-center text-xs shrink-0 transition-colors ${badgeStyle}`}>
                              {String.fromCharCode(65 + index)}
                            </span>
                            <span className="min-w-0 break-words leading-snug">{content[key]}</span>
                          </div>
                          {heroSubmitted && isCorrect && (
                            <CheckCircle2 className={`w-4 h-4 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                          )}
                          {heroSubmitted && isSelected && !isCorrect && (
                            <X className={`w-4 h-4 shrink-0 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* AI Clinical Breakdown / Explanation Drawer */}
                  {heroSubmitted && (
                    <div className={`p-3.5 rounded-lg border text-xs space-y-2 ${
                      isDark
                        ? 'bg-slate-950 border-teal-800/60 text-slate-200'
                        : 'bg-teal-50/80 border-teal-200 text-slate-900'
                    }`}>
                      <div className="flex items-center justify-between font-semibold">
                        <span className={`flex items-center gap-1.5 ${isDark ? 'text-teal-300' : 'text-teal-800'}`}>
                          <BrainCircuit className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                          AI Medical Tutor Rationale
                        </span>
                        <span className={`text-[11px] font-mono ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>
                          {content.demoYield}
                        </span>
                      </div>
                      <p className={`leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                        {heroSelectedOption === content.demoCorrectOption ? (
                          <span className={`font-semibold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                            Correct!{" "}
                          </span>
                        ) : (
                          <span className={`font-semibold ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                            Incorrect.{" "}
                          </span>
                        )}
                        {content.demoExplanation}
                      </p>
                      <div className={`pt-1 flex items-center justify-between border-t text-[11px] ${
                        isDark ? 'border-teal-900/60' : 'border-teal-200'
                      }`}>
                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                          {content.demoBlueprint}
                        </span>
                      </div>
                    </div>
                  )}

                  {!heroSubmitted && (
                    <div className={`pt-1 flex items-center justify-between text-[11px] ${
                      isDark ? 'text-slate-400' : 'text-slate-500'
                    }`}>
                      <span className="flex items-center gap-1">
                        <Sparkles className={`w-3 h-3 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                        {content.demoInstructions}
                      </span>
                      <span className="font-mono">{content.demoModeLabel}</span>
                    </div>
                  )}
                </div>

                {/* Floating Micro-Badge Bottom Left */}
                <div className={`absolute -bottom-3 -left-2 hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-lg backdrop-blur-md z-20 ${
                  isDark
                    ? 'bg-slate-900/95 border border-teal-500/30 text-teal-300'
                    : 'bg-white border border-teal-200 text-teal-800'
                }`}>
                  <CheckCircle2 className={`w-3.5 h-3.5 ${isDark ? 'text-teal-400' : 'text-teal-700'}`} />
                  <span>{content.passRateBadge}</span>
                </div>
              </div>
            </div>

            {/* Social Proof & Target Exams Strip directly under hero */}
            <div className={`mt-10 pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-6 ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <div className="flex items-center gap-2 overflow-x-auto w-full min-w-0 md:w-auto pb-1 md:pb-0 scrollbar-none">
                <span className={`text-xs font-bold uppercase tracking-wider shrink-0 mr-1 ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                  {content.blueprintsLabel}
                </span>
                {targetExams.map(exam => (
                  <span 
                    key={exam.id}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap border ${
                      isDark
                        ? 'bg-slate-900 border-slate-800 text-slate-300'
                        : 'bg-white border-slate-200 text-slate-700 shadow-xs'
                    }`}
                  >
                    {exam.name}
                  </span>
                ))}
              </div>

              <div className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium ${
                isDark ? 'text-slate-300' : 'text-slate-600'
              }`}>
                <div className="flex items-center gap-1.5">
                  <span className={`font-bold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.questionCount}
                  </span>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{content.questionCountLabel}</span>
                </div>
                <div className={`h-3 w-px ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className="flex items-center gap-1.5">
                  <span className={`font-bold tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.studentCount}
                  </span>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{content.studentCountLabel}</span>
                </div>
                <div className={`h-3 w-px ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
                <div className="flex items-center gap-1.5">
                  <span className={`font-bold tabular-nums ${isDark ? 'text-teal-400' : 'text-teal-700'}`}>
                    {content.passRate}
                  </span>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>{content.passRateLabel}</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {!pageAvailable && (
        <main className="mx-auto max-w-xl px-4 py-20 text-center">
          {pageLoading ? <p role="status">Loading page…</p> : (
            <div className="space-y-3">
              <p role="status">Landing page content is unavailable.</p>
              <button type="button" onClick={() => void onReload()} className="font-semibold underline">Retry</button>
            </div>
          )}
        </main>
      )}
      {pageAvailable && <>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        
        {/* ======================= TAB: HOME / LANDING ======================= */}
        {activeTab === 'home' && (
          <div className="space-y-16 sm:space-y-24">

            {/* TARGET EXAMS GRID (PREVIEW) */}
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.examSectionTitle}
                  </h2>
                  <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.examSectionDescription}
                  </p>
                </div>
                <button
                  onClick={() => { setActiveTab('exams'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="landing-link font-bold text-sm inline-flex items-center gap-1"
                >
                  View all {targetExams.length} exams <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {targetExams.slice(0, 6).map(exam => {
                  return (
                    <div
                      key={exam.id}
                      onClick={() => handleOpenExamDetail(exam.id)}
                      className={`group cursor-pointer rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 flex flex-col ${
                        isDark ? 'bg-slate-900/80 border-slate-800 hover:border-emerald-500/50' : 'bg-white border-slate-200 hover:border-emerald-500/50 shadow-sm'
                      }`}
                    >
                      <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                        <ExamImage
                          image={exam.image}
                          fallback={<BookOpen aria-hidden className="absolute inset-0 m-auto size-12 text-slate-500" />}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* High-contrast gradient overlay ensuring crystal clear text visibility in all themes */}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
                        <div className="absolute bottom-3 left-3 right-3">
                          <h3 className="text-lg font-extrabold text-white  leading-snug drop-shadow-md">
                            {exam.name}
                          </h3>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <p className={`text-xs line-clamp-2 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {exam.description}
                        </p>
                        
                        <div className="pt-2 border-t flex items-center justify-between text-xs font-bold text-emerald-500">
                          <span>{content.examCardButton}</span>
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* QUESTION BANK QUICK PREVIEW */}
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.questionBankTitle}
                  </h2>
                  <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.questionBankDescription}
                  </p>
                </div>
                <button
                  onClick={() => { setActiveTab('question_banks'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="landing-link font-bold text-sm inline-flex items-center gap-1"
                >
                  {content.allQuestionSetsButton} <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {questionSetsPool.slice(0, 6).map((set, idx) => (
                  <div
                    key={`popular-set-${set.id || idx}`}
                    onClick={onSignUpClick}
                    className={`group cursor-pointer p-5 rounded-2xl border transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 flex flex-col justify-between ${
                      isDark ? 'bg-slate-900 border-slate-800 hover:border-emerald-500/40 text-slate-100' : 'bg-white border-slate-200 hover:border-emerald-500/40 text-slate-900 shadow-sm'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          {set.examType ? set.examType.toUpperCase() : "MOCK SET"}
                        </span>
                      </div>

                      <h4 className="font-bold text-base leading-snug group-hover:text-emerald-500 transition-colors">
                        {set.title}
                      </h4>

                      <p className={`text-xs line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {set.description}
                      </p>
                    </div>

                    <div className="pt-4 mt-3 border-t flex items-center justify-between">
                      <div className={`flex items-center gap-3 text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {(set.questionCount ?? set.questions.length) > 0 && (
                          <span className="flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            {set.questionCount ?? set.questions.length} MCQs
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {set.durationMinutes || 60}m
                        </span>
                      </div>
                      <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                        Unlock <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ======================= STUDENT REVIEWS SECTION ======================= */}
            {testimonialsList.length > 0 && (
              <div className="space-y-6 pt-4">
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 landing-amber border border-amber-500/20">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{content.reviewRating}</span>
                  </div>
                  <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.reviewSectionTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.reviewSectionDescription}
                  </p>
                </div>

                {/* Horizontal sliding testimonial container */}
                <div className="relative max-w-2xl mx-auto px-4 sm:px-12 py-2">
                  <div className="overflow-hidden relative min-h-[220px] sm:min-h-[180px] flex items-center justify-center">
                    <AnimatePresence mode="wait">
                      {(() => {
                        const item = testimonialsList[activeTestimonialIdx % testimonialsList.length];
                        if (!item) return null;
                        return (
                          <motion.div
                            key={item.id}
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -30 }}
                            transition={{ duration: 0.3, ease: "easeInOut" }}
                            className={`w-full p-6 sm:p-8 rounded-2xl border space-y-4 relative transition-all duration-200 hover:shadow-lg ${
                              isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1 text-amber-400">
                                {[...Array(item.rating || 5)].map((_, rIdx) => (
                                  <Star key={rIdx} className="w-4 h-4 fill-amber-400" />
                                ))}
                              </div>
                            </div>

                            <p className={`text-xs sm:text-sm leading-relaxed italic ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              "{item.review}"
                            </p>
                            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800/60">
                              <div className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                {item.name}
                              </div>
                              <div className="text-xs text-emerald-500 font-medium">
                                {item.roleOrExam}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })()}
                    </AnimatePresence>
                  </div>

                  {/* Left Arrow Button */}
                  <button
                    onClick={() => {
                      setActiveTestimonialIdx((prev) => ((prev + testimonialsList.length - 1) % testimonialsList.length));
                    }}
                    className={`absolute left-0 top-1/2 -translate-y-1/2 -ml-2 sm:-ml-4 p-2 rounded-full border transition-all ${
                      isDark
                        ? 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300'
                        : 'bg-white/80 border-slate-200 hover:bg-slate-50 text-slate-700 shadow-sm'
                    }`}
                    aria-label="Previous testimonial"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  {/* Right Arrow Button */}
                  <button
                    onClick={() => {
                      setActiveTestimonialIdx((prev) => (prev + 1) % testimonialsList.length);
                    }}
                    className={`absolute right-0 top-1/2 -translate-y-1/2 -mr-2 sm:-mr-4 p-2 rounded-full border transition-all ${
                      isDark
                        ? 'bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300'
                        : 'bg-white/80 border-slate-200 hover:bg-slate-50 text-slate-700 shadow-sm'
                    }`}
                    aria-label="Next testimonial"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* Dots Pagination */}
                <div className="flex justify-center items-center gap-2 pt-2">
                  {testimonialsList.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveTestimonialIdx(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === activeTestimonialIdx % testimonialsList.length
                          ? 'w-6 bg-emerald-500'
                          : `w-2 ${isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-300 hover:bg-slate-400'}`
                      }`}
                      aria-label={`Go to slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {leadership.length > 0 && (
            <div className="space-y-6 pt-4">
              <div className="text-center max-w-2xl mx-auto space-y-2">
                <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {content.teamSectionTitle}
                </h2>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {content.teamSectionDescription}
                </p>
              </div>

              <div className="max-w-6xl mx-auto">
                <LeadershipCards editorialTeam={leadership} isDark={isDark} />
              </div>
            </div>

            )}
            {/* ======================= FREQUENTLY ASKED QUESTIONS (FAQS) SECTION ======================= */}
            {faqsList.length > 0 && (
              <div className="space-y-6 pt-4">
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {content.faqSectionTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.faqSectionDescription}
                  </p>
                </div>

                <div className="max-w-3xl mx-auto space-y-3">
                  {faqsList.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div
                        key={faq.id}
                        className={`rounded-2xl border transition-all overflow-hidden ${
                          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                        }`}
                      >
                        <button
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          aria-expanded={isOpen}
                          className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base focus:outline-none"
                        >
                          <span className={isDark ? 'text-white' : 'text-slate-900'}>{faq.question}</span>
                          <ChevronDown className={`w-5 h-5 shrink-0 text-emerald-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {isOpen && (
                          <div className={`px-4 sm:px-5 pb-5 pt-1 text-xs sm:text-sm leading-relaxed border-t ${
                            isDark ? 'text-slate-300 border-slate-800/60 bg-slate-950/40' : 'text-slate-600 border-slate-100 bg-slate-50/50'
                          }`}>
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-3xl p-8 sm:p-12 relative overflow-hidden bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border border-emerald-500/30 text-center space-y-6">
              <div className="max-w-2xl mx-auto space-y-3">
                <h3 className="text-2xl sm:text-4xl font-extrabold text-white">
                  {content.signupTitle}
                </h3>
                <p className="text-sm sm:text-base text-slate-300">
                  {content.signupDescription}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4">
                <button
                  onClick={onSignUpClick}
                  className="px-8 py-3.5 rounded-xl font-bold bg-emerald-400 text-slate-950 hover:bg-emerald-300 shadow-lg shadow-emerald-500/30 text-base"
                >
                  {content.signupButton}
                </button>
                <button
                  onClick={onLoginClick}
                  className="px-6 py-3.5 rounded-xl font-semibold border border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-white text-base"
                >
                  {content.loginButton}
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ======================= TAB: EXAMS ======================= */}
        {activeTab === 'exams' && (
          <div className="space-y-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.examsTitle}
              </h2>
              <p className={`text-sm sm:text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.examsDescription}
              </p>
            </div>

            {/* Exams Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {targetExams.map(exam => {
                return (
                  <div
                    key={exam.id}
                    onClick={() => handleOpenExamDetail(exam.id)}
                    className={`group cursor-pointer rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 flex flex-col ${
                      isDark ? 'bg-slate-900 border-slate-800 hover:border-emerald-500/50' : 'bg-white border-slate-200 hover:border-emerald-500/50 shadow-sm'
                    }`}
                  >
                    <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                      <ExamImage
                        image={exam.image}
                        fallback={<BookOpen aria-hidden className="absolute inset-0 m-auto size-12 text-slate-500" />}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      {/* High-contrast gradient overlay ensuring crystal clear text visibility in all themes */}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3">
                        <h3 className="text-xl font-extrabold text-white  leading-snug drop-shadow-md">
                          {exam.name}
                        </h3>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                        {exam.description}
                      </p>

                      <div className="pt-2 border-t flex items-center justify-between text-xs font-bold text-emerald-500">
                        <span>{content.examCardButton}</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================= TAB: EXAM DETAIL ======================= */}
        {activeTab === 'exam_detail' && (
          <div className="space-y-8">
            
            {/* Back Button */}
            <button
              onClick={() => setActiveTab('exams')}
              className={`inline-flex items-center gap-2 text-sm font-bold px-4 py-2 rounded-xl border transition-colors ${
                isDark ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white' : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100 shadow-sm'
              }`}
            >
              <ChevronRight className="w-4 h-4 rotate-180" />
              <span>Back to all exams</span>
            </button>

            {/* Exam Hero Banner */}
            <div className={`rounded-3xl border overflow-hidden shadow-xl ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="relative h-64 sm:h-72 w-full bg-slate-900">
                <ExamImage
                  image={selectedExamMeta.image}
                  fallback={<BookOpen aria-hidden className="absolute inset-0 m-auto size-12 text-slate-500" />}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/20" />
                <div className="absolute bottom-6 left-6 right-6 space-y-2">
                  <h1 className="text-2xl sm:text-4xl font-extrabold text-white  leading-snug drop-shadow-md">
                    {selectedExamMeta.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-100  max-w-3xl leading-relaxed drop-shadow font-medium">
                    {selectedExamMeta.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Syllabus Section */}
            {(() => {
              const examSubjects = (dbSubjects || []).filter(s => String(s.exam_id) === String(selectedExamMeta.id));
              if (examSubjects.length === 0) return null;
              
              return (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className={`text-xl sm:text-2xl font-extrabold tracking-tight border-l-4 border-emerald-500 pl-3.5 md:pl-4 py-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {content.examSyllabusTitle}
                      </h3>
                      <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Distribution of marks according to the {selectedExamMeta.name} curriculum.
                      </p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {examSubjects.map(sub => (
                      <div key={sub.uuid ?? sub.id} className={`p-4 rounded-2xl border flex items-center justify-between transition-all hover:border-emerald-500/50 hover:shadow-md ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                            <BookOpen className={`w-5 h-5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                          </div>
                          <div>
                            <h4 className={`font-bold text-sm leading-snug ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{sub.name}</h4>
                            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{sub.description}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={`text-sm font-black text-emerald-500`}>{sub.weight}</span>
                          <span className={`block text-[10px] uppercase font-bold tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Marks</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Targeted Question Sets for this exam */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className={`text-xl sm:text-2xl font-extrabold tracking-tight border-l-4 border-emerald-500 pl-3.5 md:pl-4 py-1.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Practice Question Sets for {selectedExamMeta.name}
                  </h3>
                  <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.examPracticeDescription}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {(() => {
                  const matchingSets = questionSetsPool.filter(set => matchesExam(set, selectedExamMeta));

                  if (matchingSets.length === 0) {
                    return (
                      <div className={`col-span-full py-12 text-center rounded-3xl p-8 space-y-3 border ${
                        isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <span className="text-4xl block">📚</span>
                        <h4 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-slate-900'}`}>{content.examEmptyTitle}</h4>
                        <p className={`text-xs sm:text-sm max-w-md mx-auto ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {content.examEmptyDescription}
                        </p>
                      </div>
                    );
                  }

                  return matchingSets.map((set, idx) => (
                    <div
                      key={`exam-detail-set-${set.id || idx}`}
                      onClick={onSignUpClick}
                      className={`group cursor-pointer p-5 rounded-2xl border transition-all duration-200 hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between ${
                        isDark ? 'bg-slate-900 border-slate-800 hover:border-emerald-500/50 text-slate-100' : 'bg-white border-slate-200 hover:border-emerald-500/50 text-slate-900 shadow-sm'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                            {set.examType ? set.examType.toUpperCase() : "GENERAL MOCK"}
                          </span>
                          {(set.questionCount ?? set.questions.length) > 0 && (
                            <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {set.questionCount ?? set.questions.length} MCQs
                          </span>
                          )}
                        </div>

                        <h4 className="font-bold text-base leading-snug group-hover:text-emerald-500 transition-colors">
                          {set.title}
                        </h4>

                        <p className={`text-xs line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {set.description}
                        </p>
                      </div>

                      <div className="pt-4 mt-3 border-t flex items-center justify-between">
                        <span className={`text-xs font-semibold flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          <Clock className="w-3.5 h-3.5" />
                          {set.durationMinutes || 60} mins
                        </span>

                        <button
                          onClick={(e) => { e.stopPropagation(); onSignUpClick(); }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" 
                              ? "bg-teal-500 text-slate-950 hover:bg-teal-400"
                              : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          } flex items-center gap-1 shadow`}
                        >
                          {set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" ? <Play className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>{set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" ? content.examTryFreeButton : content.examUnlockButton}</span>
                        </button>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>

          </div>
        )}

        {/* ======================= TAB: QUESTION BANKS ======================= */}
        {activeTab === 'question_banks' && (
          <div className="space-y-8">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.banksTitle}
              </h2>
              <p className={`text-sm sm:text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.banksDescription}
              </p>
            </div>

            {/* Filter & Search Toolbar */}
            <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}>
              
              {/* Search Bar */}
              <div className="relative w-full sm:w-80">
                <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
                <input
                  type="text"
                  placeholder="Search question set title..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Target Exam Filter Dropdown */}
              <div className="flex items-center gap-2 w-full min-w-0 sm:w-auto">
                <Filter className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className={`text-xs font-bold shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Target Exam:</span>
                <select
                  value={filterExam}
                  onChange={(e) => setFilterExam(e.target.value)}
                  className={`min-w-0 flex-1 sm:w-60 px-3 py-2 text-xs sm:text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="all">All Exams ({questionSetsPool.length} sets)</option>
                  {targetExams.map(exam => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Question Sets Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSets.map((set, idx) => (
                <div
                  key={`qb-grid-set-${set.id}-${idx}`}
                  onClick={onSignUpClick}
                  className={`group cursor-pointer p-5 rounded-2xl border transition-all duration-200 hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between ${
                    isDark ? 'bg-slate-900 border-slate-800 hover:border-emerald-500/50 text-slate-100' : 'bg-white border-slate-200 hover:border-emerald-500/50 text-slate-900 shadow-sm'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        {set.examType ? set.examType.toUpperCase() : "GENERAL MOCK"}
                      </span>
                      <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        ID: {set.id}
                      </span>
                    </div>

                    <h3 className="font-bold text-base sm:text-lg leading-snug group-hover:text-emerald-500 transition-colors">
                      {set.title}
                    </h3>

                    <p className={`text-xs line-clamp-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {set.description}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t flex items-center justify-between">
                    <div className={`flex items-center gap-3 text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {(set.questionCount ?? set.questions.length) > 0 && (
                        <span className="flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" />
                          {set.questionCount ?? set.questions.length} MCQs
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {set.durationMinutes || 60}m
                      </span>
                    </div>

                    <button
                      onClick={(e) => { e.stopPropagation(); onSignUpClick(); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1"
                          ? "bg-teal-500 text-slate-950 hover:bg-teal-400"
                          : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      } flex items-center gap-1 shadow`}
                    >
                      {set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" ? <Play className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>{set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" ? content.examTryFreeButton : content.examUnlockButton}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filteredSets.length === 0 && (
              <div className={`text-center py-16 rounded-3xl border ${isDark ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-slate-200'}`}>
                <HelpCircle className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                <h4 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>No Question Sets Match Your Filter</h4>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Try clearing your search term or selecting "All Exams".</p>
                <button
                  onClick={() => { setFilterExam('all'); setSearchQuery(''); }}
                  className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950"
                >
                  Reset Filters
                </button>
              </div>
            )}

          </div>
        )}

        {/* ======================= TAB: FEATURES ======================= */}
        {activeTab === 'features' && (
          <div className="space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.featuresTitle}
              </h2>
              <p className={`text-sm sm:text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.featuresSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {content.featuresList.map(feat => {
                const iconName = feat.iconName.toLowerCase().replace(/[^a-z0-9]/g, "");
                const Icon = Object.hasOwn(featureIcons, iconName) ? featureIcons[iconName] : BookOpen;
                return (
                  <div
                    key={feat.id}
                    className={`p-6 rounded-2xl border flex flex-col justify-between space-y-4 ${
                      isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {feat.badge}
                        </span>
                      </div>

                      <h3 className="font-bold text-lg leading-snug">
                        {feat.title}
                      </h3>

                      <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {feat.desc}
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        onClick={onSignUpClick}
                        className="landing-link text-xs font-bold flex items-center gap-1"
                      >
                        {content.featuresButton} <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================= TAB: PRICING ======================= */}
        {activeTab === 'pricing' && (
          <div className="space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.pricingTitle}
              </h2>
              <p className={`text-sm sm:text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.pricingDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {dbPackages.filter(pkg => pkg.is_active !== false && pkg.is_active !== 0 && pkg.is_active !== "0").map(p => ({
                id: p.id,
                title: p.name || p.title,
                priceNpr: Number(p.price) || 0,
                billingPeriod: p.duration ? `${p.duration} Days` : (p.days ? `${p.days} Days` : "Lifetime"),
                features: Array.isArray(p.descriptions) ? p.descriptions : (p.description ? [p.description] : []),
                highlighted: p.is_popular === true || p.is_popular === "1" || p.is_popular === 1 || p.isPopular === true || p.isPopular === "1" || p.isPopular === 1,
                badge: p.tag || (p.is_popular === true || p.is_popular === "1" || p.is_popular === 1 || p.isPopular === true || p.isPopular === "1" || p.isPopular === 1 ? content.pricingMostPopular : undefined)
              })).map((plan, idx) => (
                <div
                  key={plan.id || idx}
                  className={`rounded-3xl p-6 sm:p-8 border flex flex-col justify-between relative transition-all duration-300 ${
                    plan.highlighted
                      ? isDark 
                        ? 'bg-gradient-to-b from-slate-900 to-slate-950 border-emerald-500/60 shadow-2xl ring-2 ring-emerald-500/30'
                        : 'bg-white border-emerald-500 shadow-2xl ring-2 ring-emerald-500/30'
                      : isDark
                        ? 'bg-slate-900/70 border-slate-800 text-slate-100'
                        : 'bg-white border-slate-200 text-slate-900 shadow-md'
                  }`}
                >
                  {plan.highlighted && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-emerald-500 text-slate-950 shadow-md">
                      {plan.badge || content.pricingMostPopular}
                    </span>
                  )}

                  <div className="space-y-5">
                    <div>
                      <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{plan.title}</h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="text-3xl sm:text-4xl font-extrabold text-emerald-500">
                          {plan.priceNpr === 0 ? "Free" : `Rs. ${plan.priceNpr.toLocaleString()}`}
                        </span>
                        {plan.priceNpr > 0 && (
                          <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            / {plan.billingPeriod}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={`space-y-3 pt-4 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                      <div className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>What's included:</div>
                      {plan.features.map((feat, fIdx) => (
                        <div key={fIdx} className="flex items-start gap-2.5 text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span className={`font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-8">
                    <button
                      onClick={onSignUpClick}
                      className={`w-full py-3.5 rounded-xl text-sm font-bold transition-all ${
                        plan.highlighted
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 hover:from-emerald-400 hover:to-teal-300 shadow-lg shadow-emerald-500/20'
                          : isDark
                            ? 'bg-slate-800 text-white hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-300'
                      }`}
                    >
                      {plan.priceNpr === 0 ? content.pricingFreeButton : content.pricingSubscribeButton}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================= TAB: REFER & REWARD ======================= */}
        {activeTab === 'refer' && (
          <div className="space-y-12">
            {/* Hero Header */}
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-500/10 landing-amber border border-amber-500/20">
                <Gift className="w-3.5 h-3.5" />
                <span>{content.referralEyebrow}</span>
              </div>
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.referralTitle}
              </h2>
              <p className={`text-sm sm:text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.referralDescription}
              </p>
              
              {/* Point Highlights Badges */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs font-bold">
                <span className="px-3 py-1 rounded-full bg-emerald-500/10 landing-emerald border border-emerald-500/20">
                  +{content.referralSignupPoints} Pts (Friend Signup)
                </span>
                <span className="px-3 py-1 rounded-full bg-teal-500/10 landing-teal border border-teal-500/20">
                  +{content.referralUpgradePoints} Pts (Pro Upgrade)
                </span>
                <span className="px-3 py-1 rounded-full bg-cyan-500/10 landing-cyan border border-cyan-500/20">
                  +{content.referralFriendPoints} Pts (Friend Bonus)
                </span>
                <span className="px-3 py-1 rounded-full bg-amber-500/10 landing-amber border border-amber-500/20">
                  {content.referralCreatorPointsLabel}
                </span>
              </div>
            </div>

            {/* How It Works Step Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {content.referralSteps.map((step, idx) => (
                <div
                  key={idx}
                  className={`p-6 rounded-3xl border relative flex flex-col justify-between ${
                    isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                  }`}
                >
                  <div>
                    <div className="text-3xl font-black text-emerald-500/30 mb-3">{String(idx + 1).padStart(2, "0")}</div>
                    <h3 className="text-lg font-bold mb-2">{step.title}</h3>
                    <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{step.desc.replace(/\{(referralFriendPoints|referralSignupPoints|referralUpgradePoints)\}/g, (_, key: "referralFriendPoints" | "referralSignupPoints" | "referralUpgradePoints") => content[key])}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Referral Rules and Sample Invite */}
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Rules */}
              <div className={`p-6 rounded-3xl border space-y-4 ${
                isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
              }`}>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>{content.referralRulesTitle}</span>
                </h3>
                <ul className="space-y-2.5 text-xs">
                  {content.referralRules.split("\n").filter(Boolean).map((rule: string, rIdx: number) => (
                    <li key={rIdx} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                      <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Sample Promo Message */}
              <div className={`p-6 rounded-3xl border space-y-4 flex flex-col justify-between ${
                isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
              }`}>
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-teal-400" />
                    <span>{content.referralInviteTitle}</span>
                  </h3>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {content.referralInviteDescription}
                  </p>
                  <div className={`p-3.5 rounded-2xl text-xs font-mono mt-3 border ${
                    isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}>
                    {content.referralInvite}
                  </div>
                </div>
                <button
                  onClick={onSignUpClick}
                  className="w-full py-2.5 rounded-xl font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 text-xs shadow-md transition-all"
                >
                  {content.referralAccountButton}
                </button>
              </div>
            </div>

            {/* Reward Passes Redemption Table */}
            <div className={`max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl border space-y-6 ${
              isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}>
              <div>
                <h3 className="text-xl font-bold">{content.referralRewardsTitle}</h3>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {content.referralRewardsDescription}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {content.referralRewards.map((tier, idx) => (
                  <div 
                    key={idx}
                    className={`p-4 rounded-2xl border space-y-2 text-center flex flex-col justify-between ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        {tier.badge}
                      </span>
                      <div className={`font-extrabold text-sm mt-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>{tier.days} Days</div>
                      <div className={`text-[11px] font-semibold line-clamp-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{tier.title}</div>
                    </div>
                    <div className="text-xs text-emerald-500 font-extrabold pt-2 border-t border-slate-800/40">
                      {tier.cost} Points
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 text-center">
                <button
                  onClick={onSignUpClick}
                  className="px-8 py-3 rounded-xl font-bold bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-lg shadow-emerald-500/25 cursor-pointer"
                >
                  {content.referralJoinButton}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ======================= TAB: ABOUT US ======================= */}
        {activeTab === 'about' && (
          <div className="space-y-12">
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <h2 className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {content.aboutTitle}
              </h2>
              <div className={`text-sm sm:text-base space-y-4 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.aboutDescription.split('\n').filter(p => p.trim()).map((para, idx) => (
                  <p key={idx} className="text-center">{para.trim()}</p>
                ))}
              </div>
            </div>

            {/* Core Values */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              <div className={`p-6 rounded-3xl border space-y-2 ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'}`}>
                <ShieldCheck className="w-8 h-8 text-emerald-500 mb-2" />
                <h3 className="font-bold text-lg">{content.aboutBlueprintTitle}</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {content.aboutBlueprintDescription}
                </p>
              </div>

              <div className={`p-6 rounded-3xl border space-y-2 ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'}`}>
                <Award className="w-8 h-8 text-teal-500 mb-2" />
                <h3 className="font-bold text-lg">{content.aboutFacultyTitle}</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {content.aboutFacultyDescription}
                </p>
              </div>

              <div className={`p-6 rounded-3xl border space-y-2 ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'}`}>
                <BrainCircuit className="w-8 h-8 text-cyan-500 mb-2" />
                <h3 className="font-bold text-lg">{content.aboutLearningTitle}</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {content.aboutLearningDescription}
                </p>
              </div>
            </div>

            {leadership.length > 0 && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="text-center space-y-1">
                <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{content.leadershipTitle}</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{content.leadershipDescription}</p>
              </div>
              <LeadershipCards editorialTeam={leadership} isDark={isDark} />
            </div>
            )}

            {/* Section Editors Across All Target Exams */}
            {editors.length > 0 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h3 className={`text-xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>{content.editorsTitle}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{content.editorsDescription}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  {editors.map((ce, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border flex flex-col justify-between ${
                        isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-2">
                          <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-teal-500/10 landing-teal border border-teal-500/20">
                            {ce.examName || content.navExams}
                          </span>
                        </div>
                        <div className={`font-bold text-sm leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>{ce.name || ce.editorName}</div>
                        <div className="text-[11px] text-teal-500 font-semibold mt-0.5">{ce.designation || ce.role}</div>
                      </div>
                      {(ce.hospital || ce.institution) && (
                        <div className={`text-[10px] mt-2 pt-2 border-t ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>{ce.hospital || ce.institution}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Special Thanks & Academic Contributors */}
            {advisors.length > 0 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h3 className={`text-xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>{content.advisorsTitle}</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{content.advisorsDescription}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  {advisors.map((st, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border space-y-2 flex flex-col justify-between ${
                        isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
                      }`}
                    >
                      <div>
                        <h4 className={`font-bold text-sm leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>{st.name}</h4>
                        <p className="text-[11px] text-emerald-500 font-semibold mt-0.5">{st.designation || st.role}</p>
                      </div>
                      {(st.description || st.hospital || st.note) && (
                        <p className={`text-[11px] p-2.5 rounded-xl border leading-relaxed ${
                          isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}>
                          {st.description || st.hospital || st.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Contact & Support info */}
            <div className={`max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl border text-center space-y-4 ${
              isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
            }`}>
              <h3 className="text-xl font-bold">{content.contactTitle}</h3>
              <p className={`text-xs sm:text-sm max-w-xl mx-auto ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {content.contactDescription}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs font-bold">
                <span className={`px-3.5 py-2 rounded-xl ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'}`}>
                  {content.contactEmail}
                </span>
                <span className="px-3.5 py-2 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  {content.contactPhone}
                </span>
                <span className={`px-3.5 py-2 rounded-xl ${isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'}`}>
                  {content.contactLocation}
                </span>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* 3. FOOTER */}
      <footer className={`border-t py-12 px-4 sm:px-6 lg:px-8 mt-20 transition-colors ${
        isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-600'
      }`}>
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-5 gap-8 mb-8">
          
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center">
                <Stethoscope className="w-4.5 h-4.5 text-slate-900" />
              </div>
              <span className="break-words font-extrabold text-lg tracking-tight">
                {brandName.toLowerCase() === "prepzaa" ? (
                  <>
                    <span className={isDark ? "text-white" : "text-slate-900"}>Prep</span>
                    <span className="text-emerald-500">Zaa</span>
                  </>
                ) : (
                  <span className={isDark ? "text-white" : "text-slate-900"}>{brandName}</span>
                )}
              </span>
            </div>
            <p className="text-xs leading-relaxed">
              {content.footerDescription}
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className={`font-bold text-xs uppercase tracking-wider mb-3 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
              {content.footerExamsTitle}
            </h4>
            {targetExams.length > 0 ? (
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-xs">
                {targetExams.map((exam) => (
                  <li key={exam.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenExamDetail(String(exam.id))}
                      className="hover:text-emerald-500 text-left transition-colors cursor-pointer truncate max-w-full"
                    >
                      {exam.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No exams available yet.
              </p>
            )}
          </div>

          <div>
            <h4 className={`font-bold text-xs uppercase tracking-wider mb-3 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{content.footerPortalTitle}</h4>
            <div className="space-y-2">
              <button
                onClick={onLoginClick}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors ${
                  isDark ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 shadow-sm'
                }`}
              >
                {content.footerLoginButton}
              </button>
              <button
                onClick={onSignUpClick}
                className="w-full py-2 px-3 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              >
                {content.signupButton}
              </button>
            </div>
          </div>

        </div>

        <div className={`max-w-7xl mx-auto pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${
          isDark ? 'border-slate-800/80' : 'border-slate-300'
        }`}>
          <div>
            © {new Date().getFullYear()} {brandName}. {content.copyrightNotice}
          </div>
          <div className="flex gap-4 font-medium">
            {content.privacyBody && (
              <button type="button" onClick={() => setOpenPolicy("privacy")} className="text-left transition-colors hover:underline">
                {content.privacyLink}
              </button>
            )}
            {content.termsBody && (
              <button type="button" onClick={() => setOpenPolicy("terms")} className="text-left transition-colors hover:underline">
                {content.termsLink}
              </button>
            )}
          </div>
        </div>
      </footer>

      </>}
      {openPolicy && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setOpenPolicy(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="landing-policy-title"
            className={`max-h-[85dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-6 ${isDark ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-200 bg-white text-slate-800'}`}
            onClick={event => event.stopPropagation()}
            onKeyDown={event => { if (event.key === 'Escape') setOpenPolicy(null); }}
          >
            <div className={`flex items-start justify-between gap-3 border-b pb-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <h2 id="landing-policy-title" className="font-bold">{content[`${openPolicy}Title`]}</h2>
              <button type="button" autoFocus aria-label="Close policy" onClick={() => setOpenPolicy(null)} className="rounded-lg p-1 hover:bg-slate-500/10">
                <X className="size-5" />
              </button>
            </div>
            {content[`${openPolicy}Updated`] && <p className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{content[`${openPolicy}Updated`]}</p>}
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{content[`${openPolicy}Body`]}</p>
            <div className="flex justify-end">
              <button type="button" onClick={() => setOpenPolicy(null)} className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400">
                {content[`${openPolicy}Button`]}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
