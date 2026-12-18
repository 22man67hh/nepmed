/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  FileText, 
  HelpCircle, 
  Sparkles, 
  Lock, 
  Unlock, 
  Calendar, 
  Check, 
  Bookmark, 
  CreditCard,
  X,
  Zap,
  Tag,
  ChevronLeft,
  MapPin
} from "lucide-react";
import { Exam, QuestionSet, UserProfile } from "../types";
import ExamImage from "./ExamImage";

interface ExamSpecificViewProps {
  targetExam: string;
  allSets: QuestionSet[];
  userProfile: UserProfile;
  onUnlockSet: (setId: string) => void;
  onSubscribe: (examType: string, planDays: number, price: number) => void;
  onSelectSet: (setId: string) => void;
  onBack?: () => void;
  cmsContent?: any;
  dbExams?: Exam[];
}

export default function ExamSpecificView({
  targetExam,
  allSets,
  userProfile,
  onUnlockSet,
  onSubscribe,
  onSelectSet,
  onBack,
  cmsContent,
  dbExams = []
}: ExamSpecificViewProps) {
  const [filterType, setFilterType] = useState<"all" | "past-year" | "mock-test" | "free">("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedProvince, setSelectedProvince] = useState<string>("all");
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchaseType, setPurchaseType] = useState<"set" | "pass">("pass");
  const [targetPurchaseId, setTargetPurchaseId] = useState<string | null>(null);
  const [targetPurchasePrice, setTargetPurchasePrice] = useState<number>(0);
  const [targetPurchaseName, setTargetPurchaseName] = useState<string>("");
  const [selectedGateway, setSelectedGateway] = useState<"esewa" | "khalti" | "imepay">("esewa");
  const [isProcessing, setIsProcessing] = useState(false);
  const [premiumPackages, setPremiumPackages] = useState<any[]>([]);

  React.useEffect(() => {
    fetch("/api/premium-packages", { headers: { "Accept": "application/json" } })
      .then(res => res.json())
      .then(data => {
        const pkgs = data.data || data || [];
        setPremiumPackages(pkgs.filter((p: any) => p.is_active));
      })
      .catch(err => console.error("Failed to fetch premium packages:", err));
  }, []);

  // Filter sets for current exam
  const currentExamSets = allSets.filter(s => s.examType === targetExam);

  // Extract years for past papers dropdown
  const pastPaperYears = Array.from(
    new Set(
      currentExamSets
        .filter(s => s.type === "past-year" && s.yearOrDate)
        .map(s => s.yearOrDate!.substring(0, 4))
    )
  );

  // Check if exam is fully subscribed
  const hasActiveSub = userProfile.subscription && 
                     (userProfile.subscription.examType === targetExam || userProfile.subscription.examType === "all") &&
                     new Date(userProfile.subscription.expiresAt).getTime() > Date.now();

  // Filter sets based on tabs and provinces
  const filteredSets = currentExamSets.filter(set => {
    if (targetExam === "loksewa" && selectedProvince !== "all" && set.province !== selectedProvince) return false;
    if (filterType === "past-year" && set.type !== "past-year") return false;
    if (filterType === "mock-test" && set.type !== "mock-test") return false;
    if (filterType === "free" && !set.isFree) return false;

    // Year filter for past year questions
    if (set.type === "past-year" && selectedYear !== "all") {
      const year = set.yearOrDate?.substring(0, 4);
      if (year !== selectedYear) return false;
    }

    return true;
  });

  // Sort sets chronologically descending (newest first)
  const sortedSets = [...filteredSets].sort((a, b) => {
    const valA = a.yearOrDate || "";
    const valB = b.yearOrDate || "";
    return valB.localeCompare(valA);
  });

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

  const examDescriptions: { [key: string]: string } = {};
  if (dbExams && dbExams.length > 0) {
    dbExams.forEach(exam => {
      examDescriptions[exam.slug || exam.code] = exam.description || `Prepare for ${exam.name} with our high-yield test series.`;
    });
  } else {
    examDescriptions["mec-ug"] = "Medical Education Commission - Undergraduate (MBBS/BDS/BSc Nursing Entrance Exam preparation modules and detailed past papers).";
    examDescriptions["mec-pg"] = "Medical Education Commission - Postgraduate (MD/MS MDGP entrance modules with advanced clinical case explanations).";
    examDescriptions["nmcle"] = "Nepal Medical Council Licensing Exam (booster question sets aligned with official syllabus blocks & past papers).";
    examDescriptions["ku-mcq"] = "Kathmandu University undergraduate entrance and licensing examination past question bank.";
    examDescriptions["loksewa"] = "Public Service Commission (Loksewa Aayog) General Medical Officer and Healthcare Services exams.";
  }

  const currentCmsExam = cmsContent?.targetExams?.find((e: any) => e.id === targetExam);
  const examImage = dbExams.find(exam => (exam.slug || exam.code) === targetExam || String(exam.id) === targetExam)?.image;
  const headingText = currentCmsExam?.setwiseHeading || currentCmsExam?.name || examLabels[targetExam] || "Target Arena";
  const subheadingText = currentCmsExam?.setwiseSubheading || currentCmsExam?.description || examDescriptions[targetExam] || "Select any of the curated question papers below to begin...";

  const handleOpenSetPurchase = (set: QuestionSet) => {
    setPurchaseType("set");
    setTargetPurchaseId(set.id);
    setTargetPurchasePrice(set.price);
    setTargetPurchaseName(set.title);
    setShowPurchaseModal(true);
  };

  const handleOpenPassPurchase = async (pkgId: string) => {
    setIsProcessing(true);
    try {
      const token = localStorage.getItem("nepmed_auth_token");
      const res = await fetch("/api/payment/khalti/initiate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ package_id: pkgId })
      });

      const json = await res.json();
      
      if (json.status && json.payment_url) {
        window.location.href = json.payment_url;
      } else {
        alert("Failed to initiate Khalti payment: " + (json.message || "Unknown error"));
        setIsProcessing(false);
      }
    } catch (err) {
      console.error(err);
      alert("Network error while communicating with Khalti server.");
      setIsProcessing(false);
    }
  };

  const handleConfirmPurchase = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setShowPurchaseModal(false);
      
      if (purchaseType === "set" && targetPurchaseId) {
        onUnlockSet(targetPurchaseId);
      } else if (purchaseType === "pass" && targetPurchaseId) {
        const days = parseInt(targetPurchaseId.split("-")[0]);
        onSubscribe(targetExam, days, targetPurchasePrice);
      }
    }, 1500);
  };

  return (
    <div className="portal-page space-y-6 text-portal-text">
      
      {/* Exam Page Header */}
      <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="absolute top-0 right-0 w-64 h-64 bg-portal-brand/5 rounded-full blur-3xl translate-x-1/3 -translate-y-1/3" />
        <div className="flex items-start gap-4 z-10">
          {onBack && (
            <button
              onClick={onBack}
              className="text-portal-muted hover:text-portal-text p-2.5 bg-portal-inset hover:bg-portal-inset rounded-xl border border-portal-border cursor-pointer shrink-0 transition-colors flex items-center justify-center mt-1"
              title="Back to Dashboard"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-portal-text tracking-tight flex items-center gap-3">
              <ExamImage
                image={examImage}
                className="size-10 shrink-0 rounded-lg object-cover"
                fallback={<Sparkles className="w-7 h-7 text-portal-brand shrink-0" />}
              />
              {headingText}
            </h2>
            <p className="text-portal-muted text-sm max-w-2xl mt-2 leading-relaxed">
              {subheadingText}
            </p>
          </div>
        </div>

        {hasActiveSub && (
          <div className="mt-4 inline-flex items-center gap-2 bg-portal-brand/10 border border-portal-brand/25 px-3.5 py-1.5 rounded-lg text-portal-brand text-xs font-bold">
            <Unlock className="w-3.5 h-3.5" /> Full Access Pass Active (Expires {new Date(userProfile.subscription!.expiresAt).toLocaleDateString()})
          </div>
        )}
      </div>

      {/* Main Filter Tabs and Content */}
      <div className="space-y-4">
        
        {/* Navigation bar and filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-portal-border pb-2">
          
          {/* Main tabs */}
          <div className="flex gap-2.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => { setFilterType("all"); setSelectedYear("all"); }}
              className={`px-3.5 min-h-10 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterType === "all" 
                  ? "bg-portal-inset text-portal-text border border-portal-border"
                  : "text-portal-muted hover:text-portal-text"
              }`}
            >
              All Sets ({currentExamSets.length})
            </button>
            <button
              onClick={() => { setFilterType("past-year"); setSelectedYear("all"); }}
              className={`px-3.5 min-h-10 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterType === "past-year" 
                  ? "bg-portal-inset text-portal-text border border-portal-border"
                  : "text-portal-muted hover:text-portal-text"
              }`}
            >
              Past Year Papers
            </button>
            <button
              onClick={() => { setFilterType("mock-test"); setSelectedYear("all"); }}
              className={`px-3.5 min-h-10 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterType === "mock-test" 
                  ? "bg-portal-inset text-portal-text border border-portal-border"
                  : "text-portal-muted hover:text-portal-text"
              }`}
            >
              Mock Tests
            </button>
            <button
              onClick={() => { setFilterType("free"); setSelectedYear("all"); }}
              className={`px-3.5 min-h-10 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterType === "free" 
                  ? "bg-portal-brand/10 text-portal-brand border border-portal-brand/25"
                  : "text-portal-muted hover:text-portal-text"
              }`}
            >
              Free Sets Only
            </button>
          </div>

          {targetExam === "loksewa" && (
            <div className="flex items-center gap-2 bg-portal-inset p-1.5 rounded-xl border border-portal-border">
              <span className="text-xs font-bold text-portal-muted uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Province Filter:
              </span>
              <select
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="bg-portal-surface border border-portal-control text-portal-secondary text-xs rounded-lg py-1 px-2.5 focus:border-portal-brand cursor-pointer font-sans"
              >
                <option value="all">All Provinces / Central</option>
                <option value="central">Central Loksewa</option>
                <option value="koshi">Koshi Province</option>
                <option value="bagmati">Bagmati Province</option>
                <option value="madesh">Madhesh Province</option>
                <option value="gandaki">Gandaki Province</option>
                <option value="lumbini">Lumbini Province</option>
                <option value="karnali">Karnali Province</option>
                <option value="sudurpaschim">Sudurpaschim Province</option>
              </select>
            </div>
          )}

          {/* Sub-Filters: Date/Year selector if Past Years are viewed */}
          {(filterType === "past-year" || filterType === "all") && pastPaperYears.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-portal-muted uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Date Filter:
              </span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-portal-surface border border-portal-control text-portal-secondary text-xs rounded-lg py-1 px-2.5 focus:border-portal-brand cursor-pointer"
              >
                <option value="all">All Dates</option>
                {pastPaperYears.map(year => (
                  <option key={year} value={year}>{year} Sets</option>
                ))}
              </select>
            </div>
          )}

        </div>

        {/* Set Cards List Grid */}
        {sortedSets.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedSets.map((set) => {
              const isUnlocked = set.isFree === true || (set as any).is_free === true || (set as any).is_free === 1 || (set as any).is_free === "1" || hasActiveSub || userProfile.purchasedSetIds.includes(set.id);
              
              return (
                <div 
                  key={set.id}
                  className="bg-portal-surface border border-portal-border rounded-xl p-5 hover:border-portal-border transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Top status headers */}
                    <div className="flex justify-between items-start gap-2 mb-3">
                      <span className={`text-xs font-extrabold px-2 py-0.5 rounded border uppercase flex items-center gap-1 ${
                        set.type === "past-year" 
                          ? "bg-portal-inset text-portal-secondary border-portal-border"
                          : "bg-portal-brand/10 text-portal-brand border-portal-brand/25"
                      }`}>
                        <FileText className="w-3 h-3" />
                        {set.type === "past-year" ? "Past Year" : "Mock Test"}
                      </span>

                      {set.isFree ? (
                        <span className="text-xs font-extrabold text-portal-brand bg-portal-brand/10 border border-portal-brand/25 px-2 py-0.5 rounded uppercase flex items-center gap-1">
                          <Zap className="w-3 h-3 text-portal-brand" /> Free Set
                        </span>
                      ) : isUnlocked ? (
                        <span className="text-xs font-extrabold text-portal-brand bg-portal-brand/10 border border-portal-brand/25 px-2 py-0.5 rounded uppercase flex items-center gap-1">
                          <Unlock className="w-3 h-3" /> Unlocked
                        </span>
                      ) : (
                        <span className="text-xs font-extrabold text-portal-accent bg-portal-accent/10 border border-portal-accent/25 px-2 py-0.5 rounded uppercase flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Locked
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h4 className="text-base font-bold text-portal-text tracking-tight leading-snug">
                      {set.title}
                    </h4>

                    {/* Stats */}
                    <div className="flex items-center gap-x-4 mt-2 text-xs text-portal-muted">
                      <span>{set.questionCount ?? set.questions.length} Questions</span>
                      <span>•</span>
                      <span>{set.durationMinutes} Minutes</span>
                      {set.yearOrDate && (
                        <>
                          <span>•</span>
                          <span>{set.yearOrDate}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Footer actions */}
                  <div className="mt-5 pt-4 border-t border-portal-border flex items-center justify-between gap-4">
                    <div className="text-left">
                      {set.isFree ? (
                        <p className="text-sm font-black text-portal-brand">FREE</p>
                      ) : (
                        <div>
                          <p className="text-xs text-portal-muted leading-none">Price</p>
                          <p className="text-sm font-black text-portal-text mt-0.5">Rs. {set.price}</p>
                        </div>
                      )}
                    </div>

                    {isUnlocked ? (
                      <button
                        onClick={() => onSelectSet(set.id)}
                        className="portal-primary-button font-bold px-4 py-2 rounded-lg text-xs min-h-10 flex items-center gap-1.5 cursor-pointer transition-colors shadow-md shadow-emerald-500/5"
                      >
                        <span>Start Practice</span>
                        <Unlock className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenSetPurchase(set)}
                        className="bg-portal-accent/10 hover:bg-portal-accent/20 text-portal-accent border border-portal-accent/30 font-bold px-4 py-2 rounded-lg text-xs min-h-10 flex items-center gap-1.5 cursor-pointer transition-colors shadow-md shadow-amber-500/5"
                      >
                        <span>Buy Set</span>
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Subscription/Access Package Grid */}
        {!hasActiveSub && premiumPackages.length > 0 && (
          <div className="space-y-4 pt-6 border-t border-portal-border">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-portal-text tracking-tight">🎯 Premium Memberships</h3>
              <span className="text-xs text-portal-muted font-sans">Unlock all question sets, answers, and AI explanations</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {premiumPackages.map((pkg, index) => {
                const isPopular = pkg.is_popular === true || pkg.is_popular === "1" || pkg.is_popular === 1;
                const isFree = pkg.is_free === true || pkg.is_free === "1" || pkg.is_free === 1;
                const priceDisplay = isFree ? "Free" : `Rs. ${pkg.price}`;
                
                // Colors based on index for variety
                const colors = [
                  { text: "text-portal-brand", bg: "bg-portal-brand/10", border: "border-portal-brand/20", btn: "bg-portal-inset hover:bg-portal-hover text-portal-text" },
                  { text: "text-portal-accent", bg: "bg-portal-accent/10", border: "border-portal-accent/20", btn: "portal-primary-button shadow-emerald-500/10" },
                  { text: "text-portal-secondary", bg: "bg-portal-inset", border: "border-portal-border", btn: "bg-portal-inset hover:bg-portal-hover text-portal-text" }
                ];
                const theme = colors[index % colors.length];

                return (
                  <div key={pkg.id} className={`bg-portal-surface border ${isPopular ? 'border-2 border-portal-brand/30 shadow-lg shadow-emerald-500/5' : 'border-portal-border hover:border-portal-control'} p-5 rounded-xl transition-all flex flex-col justify-between relative`}>
                                          <h4 className="text-base font-bold text-portal-text">{pkg.name}</h4>

                    {isPopular && (
                      <div className="absolute -top-3 right-4 bg-portal-brand/10 text-portal-brand text-xs font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        Most Popular
                      </div>
                    )}
                    <div>
                      <span className={`text-xs font-bold uppercase tracking-wider ${theme.text} ${theme.bg} px-2 py-0.5 rounded border ${theme.border} mb-3.5 inline-block`}>
                        {pkg.duration} Days Access
                      </span>
                      <p className="text-xs text-portal-muted mt-1 font-sans line-clamp-2">{pkg.description || "Comprehensive access to all prep materials."}</p>
                    </div>
                    <div className="mt-5">
                      <div className="flex items-baseline gap-1 mb-3 font-mono">
                        <span className={`text-2xl font-black ${isPopular ? 'text-portal-brand' : 'text-portal-text'}`}>{priceDisplay}</span>
                        {!isFree && <span className="text-portal-muted text-xs font-sans">/ {pkg.duration} Days</span>}
                      </div>
                      {userProfile.activePackages?.some((ap: any) => ap.id === pkg.id) ? (
                        <div className="w-full font-bold uppercase tracking-widest text-center py-2 px-3 rounded-lg text-xs bg-portal-brand/10 text-portal-brand cursor-default">
                          Subscribed
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenPassPurchase(pkg.id)}
                          disabled={isProcessing}
                          className={`w-full font-semibold py-2 px-3 rounded-lg text-xs transition-colors cursor-pointer ${theme.btn} ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {isProcessing ? "Processing..." : isFree ? "Claim Free Pass" : `Unlock ${pkg.duration}-Day Pass`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {showPurchaseModal && (
        <div className="fixed inset-0 bg-portal-scrim backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-portal-surface border border-portal-border rounded-2xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-6 relative shadow-2xl">
            <button
              onClick={() => setShowPurchaseModal(false)}
              className="absolute top-4 right-4 text-portal-muted hover:text-portal-text transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-6">
              <span className="w-12 h-12 rounded-full bg-portal-brand/10 flex items-center justify-center mx-auto mb-3 border border-portal-brand/25">
                <CreditCard className="w-6 h-6 text-portal-brand" />
              </span>
              <h3 className="text-xl font-bold text-portal-text tracking-tight">Checkout Details</h3>
              <p className="text-xs text-portal-muted mt-1">Unlock Nepalese medical prep premium resources instantly</p>
            </div>

            <div className="bg-portal-inset rounded-xl p-4 border border-portal-border mb-6 space-y-2">
              <div className="flex justify-between text-xs text-portal-muted">
                <span>Product Name</span>
                <span className="font-semibold text-portal-text truncate max-w-[200px]" title={targetPurchaseName}>
                  {targetPurchaseName}
                </span>
              </div>
              <div className="flex justify-between text-xs text-portal-muted">
                <span>Subject / Exam</span>
                <span className="font-semibold text-portal-text capitalize">{examLabels[targetExam]}</span>
              </div>
              <div className="border-t border-portal-border pt-2 flex justify-between text-sm">
                <span className="font-bold text-portal-text">Amount Due</span>
                <span className="font-black text-portal-brand">Rs. {targetPurchasePrice}</span>
              </div>
            </div>

            {/* Nepalese Gateway Selector */}
            <div className="space-y-2.5 mb-6">
              <p className="text-xs font-semibold text-portal-muted uppercase tracking-wider">Select Nepal Payment Option</p>
              
              <div className="grid grid-cols-3 gap-2">
                
                {/* eSewa */}
                {/* <button
                  onClick={() => setSelectedGateway("esewa")}
                  className={`border p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    selectedGateway === "esewa" 
                      ? "border-emerald-500 bg-emerald-500/5 text-white" 
                      : "border-slate-800 bg-slate-950/20 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-green-600 flex items-center justify-center text-slate-950 font-black text-[10px]">
                    e
                  </div>
                  <span className="text-[10px] font-bold">eSewa Pay</span>
                </button> */}

                {/* Khalti */}
                <button
                  onClick={() => setSelectedGateway("khalti")}
                  className={`border p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    selectedGateway === "khalti" 
                      ? "border-portal-brand/50 bg-portal-brand/10 text-portal-text"
                      : "border-portal-border bg-portal-inset text-portal-muted hover:border-portal-border"
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-portal-inset flex items-center justify-center text-portal-brand font-black text-xs">
                    k
                  </div>
                  <span className="text-xs font-bold">Khalti Wallet</span>
                </button>

                {/* IME Pay */}
                {/* <button
                  onClick={() => setSelectedGateway("imepay")}
                  className={`border p-3 rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    selectedGateway === "imepay" 
                      ? "border-red-500 bg-red-500/5 text-white" 
                      : "border-slate-800 bg-slate-950/20 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <div className="w-6 h-6 rounded-full bg-red-600 flex items-center justify-center text-slate-950 font-black text-[10px]">
                    i
                  </div>
                  <span className="text-[10px] font-bold">IME Pay</span>
                </button> */}

              </div>
            </div>

            <button
              onClick={handleConfirmPurchase}
              disabled={isProcessing}
              className="w-full portal-primary-button font-black py-3 rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10"
            >
              {isProcessing ? (
                <>
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Connecting to Gateway...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Proceed to Secure Pay (Rs. {targetPurchasePrice})
                </>
              )}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
