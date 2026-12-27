/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { 
  UserProfile, 
  QuestionSet, 
  UserProgress, 
  BookmarkedQuestion, 
  Question,
  CMSContent,
  Exam
} from "./types";

import { 
  Menu, 
  Search, 
  ChevronRight, 
  User, 
  LogOut, 
  Sun, 
  Moon, 
  Stethoscope
} from "lucide-react";

// Components
import Sidebar from "./components/Sidebar";
import LoginScreen from "./components/LoginScreen";
import LandingPage from "./components/LandingPage";
import { examKey, resolveExam, canOpenPaper } from "./studentPapers";
import { adminAuthHeaders } from "./adminApi";
import { applyDocumentBranding, fetchSiteSettings, resolveSettingAssetUrl, type SiteSettings } from "./siteSettings";
import DashboardView from "./components/DashboardView";
import ExamSpecificView from "./components/ExamSpecificView";
import PracticeSession from "./components/PracticeSession";
import AdminPanel from "./components/AdminPanel";
import CustomAdminPanel from "./components/CustomAdminPanel";
import BookmarksView from "./components/BookmarksView";
import AITutorModal from "./components/AITutorModal";
import TestHistoryView from "./components/TestHistoryView";
import LeaderboardView from "./components/LeaderboardView";
import ForumView from "./components/ForumView";
import AboutUsView from "./components/AboutUsView";
import PracticeView from "./components/PracticeView";
import SubscriptionView from "./components/SubscriptionView";
import ReferEarnView from "./components/ReferEarnView";
import AdminLoginScreen from "./components/AdminLoginScreen";
import { fetchPages, pageObject, type PageRecord } from "./pageContent";

const INITIAL_CMS_CONTENT: CMSContent = {
  brandName: "PrepzaNepal"
};

class LocalErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error("LocalErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-slate-900 border border-slate-800 text-slate-100 rounded-2xl m-6 font-sans text-xs space-y-3 shadow-2xl">
          <h2 className="text-sm font-extrabold uppercase text-rose-500 flex items-center gap-2">
            <span>🚨 Premium Admin Room Crash Telemetry</span>
          </h2>
          <p className="font-bold text-slate-200">{String(this.state.error?.message || this.state.error)}</p>
          <pre className="p-3 bg-slate-950 rounded overflow-x-auto text-[10px] text-slate-400 font-mono max-h-96">
            {this.state.error?.stack}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const attemptParam = new URLSearchParams(location.search).get("timedAttempt");
  const timedAttemptId = attemptParam && /^[1-9]\d*$/.test(attemptParam) ? attemptParam : undefined;
  const [baseCmsContent, setBaseCmsContent] = useState<CMSContent>(INITIAL_CMS_CONTENT);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [mobileLogoError, setMobileLogoError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchSiteSettings(controller.signal)
      .then(data => {
        if (!controller.signal.aborted && data) {
          setSiteSettings(data);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          console.error("Failed to load site settings:", err);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    applyDocumentBranding(siteSettings);
    setMobileLogoError(false);
  }, [siteSettings]);
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [pagesLoading, setPagesLoading] = useState(true);
  const [pagesError, setPagesError] = useState("");
  const [showLogin, setShowLogin] = useState(false);

  const loadPages = useCallback(async (signal?: AbortSignal) => {
    setPagesLoading(true);
    setPagesError("");
    try {
      const records = await fetchPages(signal);
      if (!signal?.aborted) setPages(records);
    } catch (error) {
      if (!signal?.aborted) {
        setPagesError(error instanceof Error ? error.message : "Could not load pages.");
      }
    } finally {
      if (!signal?.aborted) setPagesLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadPages(controller.signal);
    return () => controller.abort();
  }, [loadPages]);

  const landingPage = pages.find(page => page.slug === "landing-page");
  const landingOverrides = useMemo(() => pageObject(landingPage?.content), [landingPage]);
  const cmsContent = useMemo(() => {
    const dashboardOverrides = pageObject(pages.find(page => page.slug === "user-dashboard")?.content);
    const sidebarItemsOverride = Array.isArray(dashboardOverrides.sidebarItems)
      ? (dashboardOverrides.sidebarItems as CMSContent["sidebarItems"])
      : undefined;
    return {
      ...baseCmsContent,
      ...landingOverrides,
      ...dashboardOverrides,
      brandName: siteSettings?.name?.trim() || (dashboardOverrides.brandName as string) || (landingOverrides.brandName as string) || baseCmsContent.brandName,
      sidebarItems: sidebarItemsOverride ?? baseCmsContent.sidebarItems,
      dashboardLabels: {
        ...baseCmsContent.dashboardLabels,
        ...pageObject(landingOverrides.dashboardLabels),
        ...pageObject(dashboardOverrides.dashboardLabels)
      }
    } as CMSContent;
  }, [baseCmsContent, landingOverrides, pages, siteSettings]);

  const hasCustomDashboardNav = useMemo(() => {
    const dashboardOverrides = pageObject(pages.find(page => page.slug === "user-dashboard")?.content);
    return Array.isArray(dashboardOverrides.sidebarItems);
  }, [pages]);

  const activeSidebarItems = useMemo(() => {
    return [...(cmsContent.sidebarItems || [])]
      .filter((item) => item.id !== "admin" && item.enabled !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [cmsContent.sidebarItems]);

  const firstActiveRoute = useMemo(() => {
    const firstInternal = activeSidebarItems
      .map((item) => (item.route || `/${item.id}`).trim())
      .find((route) => route && !/^https?:\/\//i.test(route));
    if (!firstInternal) return null;
    return firstInternal.startsWith("/") ? firstInternal : `/${firstInternal}`;
  }, [activeSidebarItems]);

  const routeResolution = useMemo(() => {
    const validScreens = [
      "dashboard", "bookmarks", "history", "leaderboard",
      "forum", "about", "practice", "set_practice", "subscription", "refer_earn"
    ];
    const path = location.pathname;
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const screen = normalizedPath.replace(/^\/+/, "");

    const configuredMatches = (cmsContent.sidebarItems || []).filter((item) => {
      if (item.id === "admin") return false;
      const itemRoute = (item.route || `/${item.id}`).trim();
      const normalizedItemRoute = itemRoute.startsWith("/") ? itemRoute : `/${itemRoute}`;
      return normalizedItemRoute === normalizedPath || item.id === screen;
    });

    const matchedEnabledNav = configuredMatches.find((item) => {
      if (item.enabled === false) return false;
      const itemRoute = (item.route || `/${item.id}`).trim();
      const normalizedItemRoute = itemRoute.startsWith("/") ? itemRoute : `/${itemRoute}`;
      return normalizedItemRoute === normalizedPath;
    }) || configuredMatches.find((item) => item.enabled !== false && item.id === screen);

    const isExplicitlyDisabled =
      configuredMatches.length > 0 && configuredMatches.every((item) => item.enabled === false);

    const isRemovedBuiltIn =
      hasCustomDashboardNav &&
      validScreens.includes(screen) &&
      !activeSidebarItems.some((item) => {
        const itemRoute = (item.route || `/${item.id}`).trim();
        const normalizedItemRoute = itemRoute.startsWith("/") ? itemRoute : `/${itemRoute}`;
        return item.id === screen || normalizedItemRoute === normalizedPath;
      });

    const matchedBuiltInByNav = matchedEnabledNav && validScreens.includes(matchedEnabledNav.id)
      ? matchedEnabledNav.id
      : null;

    const matchedCustomPage = pages.find(
      (p) => p.slug !== "landing-page" && p.slug !== "user-dashboard" && p.slug === screen
    );

    return {
      validScreens,
      normalizedPath,
      screen,
      isBlocked: isExplicitlyDisabled || isRemovedBuiltIn,
      matchedEnabledNav,
      matchedBuiltInByNav,
      matchedCustomPage
    };
  }, [location.pathname, cmsContent.sidebarItems, activeSidebarItems, hasCustomDashboardNav, pages]);

  const pageSettings = {
    pages,
    loading: pagesLoading,
    error: pagesError,
    reload: loadPages,
    onPagesChange: setPages,
    defaults: pageObject(baseCmsContent)
  };

  // Fetch dynamic CMS content configuration and sets
  useEffect(() => {
    // Fetch base CMS config
    fetch("/api/cms/content")
      .then(res => res.text())
      .then(text => {
        if (!text || text.trim() === "" || text.trim().startsWith("<")) return;
        try {
          const data = JSON.parse(text);
          if (data && data.brandName) {
            setBaseCmsContent(prev => ({ ...prev, ...data }));
          }
        } catch (e) {
          console.error("Invalid JSON from CMS content API");
        }
      })
      .catch(err => console.error("Failed to load base CMS content:", err));

    // Fetch question sets from real DB endpoint (paginated, load all pages)
    const loadAllSets = async (examsData?: any[]) => {
      try {
        let page = 1;
        let allLoaded: QuestionSet[] = [];
        let hasMore = true;

        while (hasMore) {
          const res = await fetch(`/api/question-sets?per_page=100&page=${page}`);
          const data = await res.json();

          if (!res.ok || !data.status || !data.sets) throw new Error("Invalid paper response");

          const sets: any[] = data.sets.data || data.sets;
          const mapped: QuestionSet[] = sets.map((s: any) => {
            // Map exam_id → examType slug using loaded exams
            const exams = examsData || [];
            const linkedExam = exams.find((e: any) => String(e.id) === String(s.exam_id));
            const examSlug = linkedExam ? examKey(linkedExam) : String(s.exam_id || "mec-ug");

            return {
              id: String(s.id),
              exam_id: s.exam_id,
              title: s.title || "Untitled Set",
              description: s.description,
              questionCount: s.questions_count == null ? undefined : Number(s.questions_count),
              examType: examSlug,
              type: s.type || "mock-test",
              yearOrDate: s.year_or_date || s.yearOrDate || "",
              isFree: s.is_free === true || s.is_free === 1 || s.is_free === "1",
              price: parseFloat(s.price) || 0,
              durationMinutes: parseInt(s.duration_minutes) || 60,
              province: s.province || "all",
              correctMarks: parseFloat(s.correct_marks) || 1,
              incorrectMarks: parseFloat(s.incorrect_marks) || 0,
              questions: [] // Questions loaded lazily when set is opened for editing
            };
          });

          allLoaded = [...allLoaded, ...mapped];

          const currentPage = data.sets.current_page || page;
          const lastPage = data.sets.last_page || 1;
          hasMore = currentPage < lastPage;
          page++;
        }

        if (allLoaded.length > 0) {
          setAllSets(allLoaded);
        }
      } catch (err) {
        setPaperLoadFailed(true);
        console.error("Failed to load question sets from DB:", err);
      } finally {
        setAreSetsLoading(false);
      }
    };


    // Fetch independent questions from backend (Global Pool)
    const loadAllQuestions = async () => {
      try {
        let page = 1;
        let allLoaded: Question[] = [];
        let hasMore = true;

        while (hasMore) {
          const res = await fetch(`/api/questions?per_page=100&page=${page}`);
          const data = await res.json();

          if (!data.status || !data.questions) break;

          const qs: any[] = data.questions.data || data.questions;
          const mapped: Question[] = qs.map((q: any) => {
            const opts = (q.options || []).sort((a: any, b: any) => a.option_index - b.option_index);
            const correctIdx = opts.findIndex((o: any) => o.is_correct || o.is_correct === 1 || o.is_correct === true);
            return {
              id: String(q.id),
              questionText: q.question_text || q.questionText || "",
              options: opts.map((o: any) => o.option_text || ""),
              correctOptionIndex: correctIdx >= 0 ? correctIdx : 0,
              explanation: q.explanation || "",
              subject: q.subject?.name || (typeof q.subject === "string" ? q.subject : ""),
              subjectId: q.subject_id == null ? undefined : String(q.subject_id),
              topic: q.topic?.name || (typeof q.topic === "string" ? q.topic : "")
            };
          });

          allLoaded = [...allLoaded, ...mapped];

          const currentPage = data.questions.current_page || page;
          const lastPage = data.questions.last_page || 1;
          hasMore = currentPage < lastPage;
          page++;
        }

        if (allLoaded.length > 0) {
          setIndependentQuestions(allLoaded);
        }
      } catch (err) {
        console.error("Failed to load independent questions from DB:", err);
      }
    };
    loadAllQuestions();

    // Fetch user draft questions from backend
    fetch("/api/admin/draft-questions")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setUserDraftQuestions(data);
        } else {
          fetch("/api/admin/draft-questions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userDraftQuestions)
          }).catch(err => console.error("Failed to initialize draft questions on server:", err));
        }
      })
      .catch(err => console.error("Failed to load draft questions from server:", err));

    // Fetch dynamic database categories — exams first, then use for mapping sets
    fetch("/api/exams")
      .then(res => res.json())
      .then(data => {
        if (data && data.status && Array.isArray(data.exams)) {
          setDbExams(data.exams);
          // Now load sets using exam data for proper slug mapping
          loadAllSets(data.exams);
        } else {
          setPaperLoadFailed(true);
          setAreSetsLoading(false);
        }
      })
      .catch(err => {
        console.error("Failed to load exams:", err);
        setPaperLoadFailed(true);
        setAreSetsLoading(false);
      });


    fetch("/api/subjects")
      .then(res => res.json())
      .then(data => {
        if (data && data.status && Array.isArray(data.subjects)) {
          setDbSubjects(data.subjects);
        }
      })
      .catch(err => console.error("Failed to load subjects:", err));

    fetch("/api/topics")
      .then(res => res.json())
      .then(data => {
        if (data && data.status && data.topics) {
          if (Array.isArray(data.topics)) {
            setDbTopics(data.topics);
          } else if (Array.isArray(data.topics.data)) {
            // Note: If paginated globally, this will only load the first page for the rest of the app!
            setDbTopics(data.topics.data);
          }
        }
      })
      .catch(err => console.error("Failed to load topics:", err));

    fetch("/api/premium-packages")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setDbPackages(data);
        }
      })
      .catch(err => console.error("Failed to load packages:", err));

    fetch("/api/teams")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setDbTeams(data);
        }
      })
      .catch(err => console.error("Failed to load teams:", err));
  }, []);

  const handleSaveCMSContent = async (newContent: CMSContent) => {
    try {
      const response = await fetch("/api/cms/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newContent)
      });
      const data = await response.json();
      if (data.success) {
        setBaseCmsContent(newContent);

        // Sync local CMS configurations (Exams & Subjects) to SQL Database in background
        try {
          // 1. Sync Target Exams
          const examsRes = await fetch("/api/exams");
          const examsData = await examsRes.json();
          const currentDbExams = Array.isArray(examsData.exams) ? examsData.exams : [];
          const examDbIdMap: Record<string, number> = {};

          const targetExams = newContent.targetExams || [];
          for (const exam of targetExams) {
            const slug = exam.id.toLowerCase().replace(/[^a-z0-9]/g, "-");
            const existing = currentDbExams.find((e: any) => e.slug === slug || e.name.toLowerCase() === exam.name.toLowerCase());
            
            let examDbId = null;
            const payload = {
              name: exam.name,
              description: exam.description || `${exam.name} examination preparation modules.`,
              status: "active"
            };

            if (existing) {
              examDbId = existing.id;
              await fetch(`/api/exams/${existing.id}`, {
                method: "PUT",
                headers: adminAuthHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify(payload)
              });
            } else {
              const createRes = await fetch("/api/exams", {
                method: "POST",
                headers: adminAuthHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify(payload)
              });
              const createData = await createRes.json();
              if (createData.status && createData.exam) {
                examDbId = createData.exam.id;
              }
            }
            if (examDbId) {
              examDbIdMap[exam.id] = examDbId;
            }
          }

          // Fetch fresh list of exams to get all database IDs mapped to slugs
          const freshExamsRes = await fetch("/api/exams");
          const freshExamsData = await freshExamsRes.json();
          const freshDbExams = Array.isArray(freshExamsData.exams) ? freshExamsData.exams : [];
          freshDbExams.forEach((e: any) => {
            examDbIdMap[e.slug] = e.id;
          });

          // 2. Sync Subjects
          const subjectsRes = await fetch("/api/subjects");
          const subjectsData = await subjectsRes.json();
          const currentDbSubjects = Array.isArray(subjectsData.subjects) ? subjectsData.subjects : [];

          const subjectsToSync: Array<{ name: string; icon: string; weight: number; examSlug: string }> = [];

          if (Array.isArray(newContent.mecUgClassification)) {
            newContent.mecUgClassification.forEach((sub: any) => {
              subjectsToSync.push({
                name: sub.subject,
                icon: sub.icon || "book",
                weight: sub.weight || 0,
                examSlug: sub.targetExam || "mec-ug"
              });
            });
          }

          if (Array.isArray(newContent.mecPgClassification)) {
            newContent.mecPgClassification.forEach((sub: any) => {
              subjectsToSync.push({
                name: sub.subject,
                icon: sub.icon || "book",
                weight: sub.weight || 0,
                examSlug: sub.targetExam || "mec-pg"
              });
            });
          }

          for (const sub of subjectsToSync) {
            const slug = sub.name.toLowerCase().replace(/[^a-z0-9]/g, "-");
            const examId = examDbIdMap[sub.examSlug] || null;
            const existingSub = currentDbSubjects.find((s: any) => s.slug === slug || s.name.toLowerCase() === sub.name.toLowerCase());
            
            const payload = {
              name: sub.name,
              code: sub.name.substring(0, 10).toUpperCase().replace(/[^A-Z]/g, "S"),
              description: `${sub.name} curriculum mapping.`,
              status: "active",
              icon: sub.icon,
              weight: sub.weight,
              exam_id: examId
            };

            if (existingSub) {
              await fetch(`/api/subjects/${existingSub.uuid || existingSub.id}`, {
                method: "PUT",
                headers: adminAuthHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify(payload)
              });
            } else {
              await fetch("/api/subjects", {
                method: "POST",
                headers: adminAuthHeaders({ "Content-Type": "application/json" }),
                body: JSON.stringify(payload)
              });
            }
          }
        } catch (syncErr) {
          console.error("Failed to sync exams and subjects to Laravel database:", syncErr);
        }

        return true;
      }
    } catch (err) {
      console.error("Failed to save CMS content:", err);
    }
    return false;
  };

  // 1. Initial State from LocalStorage or default
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem("nepmed_user_profile");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error parsing user profile:", e);
      }
    }
    return {
      id: "",
      email: "",
      name: "",
      avatarUrl: "",
      isLoggedIn: false,
      purchasedSetIds: []
    };
  });

  const [selectedExam, setTargetExam] = useState<string>(() => {
    const saved = localStorage.getItem("nepmed_target_exam");
    return saved || "mec-ug";
  });

  const [activeScreen, setActiveScreen] = useState<"dashboard" | "bookmarks" | "admin" | "custom_admin" | "history" | "leaderboard" | "forum" | "about" | "practice" | "set_practice" | "subscription" | "refer_earn" | "custom_page" | "route_blocked">("dashboard");
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [customWorkoutSet, setCustomWorkoutSet] = useState<QuestionSet | null>(null);
  const [customWorkoutMode, setCustomWorkoutMode] = useState<"timed" | "tutor" | null>(null);
  
  // Theme state
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("nepmed_theme") as "dark" | "light") || "dark";
  });

  // Settings & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [appSettings, setAppSettings] = useState(() => {
    const saved = localStorage.getItem("nepmed_app_settings");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {
      strictTimer: true,
      autoExplanations: true,
      soundOn: true
    };
  });

  const [cookieAccepted, setCookieAccepted] = useState(() => {
    return localStorage.getItem("nepmed_cookies_accepted") === "true";
  });

  const handleAcceptCookies = () => {
    localStorage.setItem("nepmed_cookies_accepted", "true");
    setCookieAccepted(true);
  };

  // Apply theme class to document
  useEffect(() => {
    localStorage.setItem("nepmed_theme", theme);
    if (theme === "light") {
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
    }
  }, [theme]);



  useEffect(() => {
    localStorage.setItem("nepmed_app_settings", JSON.stringify(appSettings));
  }, [appSettings]);


  // Local profile states
  const [profileFormName, setProfileFormName] = useState("");
  const [profileFormAge, setProfileFormAge] = useState<string | number>("");
  const [profileFormSex, setProfileFormSex] = useState("Male");

  useEffect(() => {
    if (showSettingsModal) {
      setProfileFormName(userProfile.name || "");
      setProfileFormAge(userProfile.age || "");
      setProfileFormSex(userProfile.sex || "Male");
    }
  }, [showSettingsModal, userProfile]);

  const [allSets, setAllSets] = useState<QuestionSet[]>(() => {
    // Start with empty — data is loaded from DB via API in useEffect below
    return [];
  });
  const [paperLoadFailed, setPaperLoadFailed] = useState(false);
  const [areSetsLoading, setAreSetsLoading] = useState(true);

  const [progressList, setProgressList] = useState<UserProgress[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [historyRevision, setHistoryRevision] = useState(0);
  const refreshHistory = useCallback(() => setHistoryRevision(revision => revision + 1), []);

  useEffect(() => {
    const fetchUserProfile = async () => {
      if (userProfile.isLoggedIn) {
        try {
          const token = localStorage.getItem("nepmed_auth_token");
          
          // Fetch freshest user profile (syncs activePackages)
          const meRes = await fetch("/api/me", {
            headers: {
              "Accept": "application/json",
              "Authorization": `Bearer ${token}`
            }
          });
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData.user) {
              setUserProfile(prev => {
                const updated = {
                  ...prev,
                  activePackages: meData.user.active_packages || meData.user.activePackages || []
                };
                localStorage.setItem("nepmed_user_profile", JSON.stringify(updated));
                return updated;
              });
            }
          }

        } catch (err) {
          console.error("Failed to fetch profile:", err);
        }
      }
    };
    fetchUserProfile();
  }, [userProfile.isLoggedIn]);

  const viewingHistory = activeScreen === "history" && !timedAttemptId;
  useEffect(() => {
    if (!userProfile.isLoggedIn) return;

    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError("");

    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem("nepmed_auth_token");
        if (!token) throw new Error("Sign in again to load your report.");

        const response = await fetch("/api/my-history", {
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` }
        });
        if (!response.ok) throw new Error("Your report could not be loaded.");

        const { data } = await response.json();
        if (!Array.isArray(data)) throw new Error("Your report could not be loaded.");
        if (!controller.signal.aborted) setProgressList(data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistoryError(error instanceof Error ? error.message : "Your report could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setHistoryLoading(false);
      }
    };

    void fetchHistory();
    return () => controller.abort();
  }, [userProfile.isLoggedIn, userProfile.id, viewingHistory, historyRevision]);

  const [bookmarks, setBookmarks] = useState<BookmarkedQuestion[]>(() => {
    const saved = localStorage.getItem("nepmed_bookmarks");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error parsing bookmarks:", e);
      }
    }
    return [];
  });

  const [independentQuestions, setIndependentQuestions] = useState<Question[]>([]);

  const [userDraftQuestions, setUserDraftQuestions] = useState<Question[]>(() => {
    const saved = localStorage.getItem("nepmed_user_draft_questions");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error parsing user draft questions:", e);
      }
    }
    return [];
  });

  const [activeTutorQuestion, setActiveTutorQuestion] = useState<Question | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [dbExams, setDbExams] = useState<Exam[]>([]);
  const targetExam = resolveExam(selectedExam, dbExams);
  const [dbSubjects, setDbSubjects] = useState<any[]>([]);
  const [dbTopics, setDbTopics] = useState<any[]>([]);
  const [dbPackages, setDbPackages] = useState<any[]>([]);
  const [dbTeams, setDbTeams] = useState<any[]>([]);

  useEffect(() => {
    (window as any).__dbExams = dbExams;
  }, [dbExams]);

  // 2. Synchronize State to LocalStorage
  useEffect(() => {
    localStorage.setItem("nepmed_user_profile", JSON.stringify(userProfile));
  }, [userProfile]);

  useEffect(() => {
    localStorage.setItem("nepmed_target_exam", targetExam);
  }, [targetExam]);

  // 2b. Synchronize React Router Paths with Screen States
  useEffect(() => {
    const path = location.pathname;
    
    if (path.startsWith("/admin/login")) {
      // Handled by rendering block
    } else if (path.startsWith("/admin")) {
      if (activeScreen !== "custom_admin") {
        setActiveScreen("custom_admin");
      }
    } else if (path === "/login") {
      if (userProfile.isLoggedIn && !pagesLoading) {
        navigate(firstActiveRoute || "/dashboard", { replace: true });
      }
    } else if (path === "/") {
      if (userProfile.isLoggedIn) {
        if (userProfile.role === "admin") {
          navigate("/admin");
        } else if (!pagesLoading) {
          navigate(firstActiveRoute || "/dashboard", { replace: true });
        }
      } else {
        navigate("/login");
      }
    } else {
      if (!userProfile.isLoggedIn && !["/payment-success", "/payment-failed"].includes(path)) return;

      const {
        validScreens,
        normalizedPath,
        screen,
        isBlocked,
        matchedEnabledNav,
        matchedBuiltInByNav,
        matchedCustomPage
      } = routeResolution;

      if (screen === "payment-success") {
        alert("Payment Authorized Successfully! Your account has been upgraded to Premium.");
        navigate(firstActiveRoute || "/dashboard", { replace: true });
        return;
      }
      if (screen === "payment-failed") {
        alert("Payment Failed or Cancelled. Please try again.");
        const subEnabled = activeSidebarItems.some(item => item.id === "subscription");
        navigate(subEnabled ? "/subscription" : (firstActiveRoute || "/dashboard"), { replace: true });
        return;
      }

      if (pagesLoading) return;

      if (isBlocked) {
        if (firstActiveRoute && firstActiveRoute !== normalizedPath) {
          navigate(firstActiveRoute, { replace: true });
        } else if (activeScreen !== "route_blocked") {
          setActiveScreen("route_blocked");
        }
        return;
      }

      if (matchedBuiltInByNav) {
        if (activeScreen !== matchedBuiltInByNav) {
          setActiveScreen(matchedBuiltInByNav as any);
        }
      } else if (validScreens.includes(screen)) {
        if (activeScreen !== screen) {
          setActiveScreen(screen as any);
        }
      } else if (matchedEnabledNav || matchedCustomPage) {
        if (activeScreen !== "custom_page") {
          setActiveScreen("custom_page");
        }
      } else if (firstActiveRoute && firstActiveRoute !== normalizedPath) {
        navigate(firstActiveRoute, { replace: true });
      } else if (activeScreen !== "route_blocked") {
        setActiveScreen("route_blocked");
      }
    }
  }, [location.pathname, userProfile.isLoggedIn, userProfile.role, pagesLoading, routeResolution, activeSidebarItems, firstActiveRoute]);

  // Sets are now DB-driven via /api/question-sets — no localStorage or /api/admin/sets sync needed


  // Sync custom sets added from the CMS target exams into allSets dynamically
  useEffect(() => {
    if (cmsContent?.targetExams) {
      setAllSets((prevSets) => {
        let changed = false;
        const updated = [...prevSets];
        
        cmsContent.targetExams.forEach((exam: any) => {
          exam.subcategories?.forEach((sub: any) => {
            sub.sets?.forEach((s: any) => {
              const existingIdx = updated.findIndex(set => set.id === s.id);
              if (existingIdx !== -1) {
                const existing = updated[existingIdx];
                if (
                  existing.title !== s.title ||
                  existing.price !== s.price ||
                  existing.durationMinutes !== s.durationMinutes ||
                  existing.isFree !== s.isFree ||
                  existing.type !== s.type ||
                  existing.yearOrDate !== s.yearOrDate ||
                  existing.province !== s.province ||
                  JSON.stringify(existing.questions) !== JSON.stringify(s.questions)
                ) {
                  updated[existingIdx] = {
                    ...existing,
                    title: s.title,
                    price: s.price,
                    durationMinutes: s.durationMinutes,
                    isFree: s.isFree,
                    type: s.type,
                    yearOrDate: s.yearOrDate,
                    province: s.province,
                    questions: s.questions && s.questions.length > 0 ? s.questions : existing.questions
                  };
                  changed = true;
                }
              } else {
                // Add new set
                updated.push({
                  id: s.id,
                  title: s.title,
                  examType: exam.id,
                  type: s.type || "mock-test",
                  isFree: s.isFree === true || s.isFree === "1" || s.isFree === 1 || (s as any).is_free === true || (s as any).is_free === "1" || (s as any).is_free === 1,
                  price: s.price || 0,
                  durationMinutes: s.durationMinutes || 60,
                  yearOrDate: s.yearOrDate || "2026",
                  province: s.province || "all",
                  questions: s.questions && s.questions.length > 0 ? s.questions : [
                    {
                      id: `q-${s.id}-1`,
                      questionText: `Sample Question from ${s.title}?`,
                      options: ["Option A", "Option B", "Option C", "Option D"],
                      correctOptionIndex: 0,
                      explanation: "Detailed clinical explanation from Nepalmed CMS.",
                      subject: "General Medicine"
                    }
                  ]
                });
                changed = true;
              }
            });
          });
        });

        // Delete custom sets that were removed in the CMS target exam subcategories
        const cmsSetIds = new Set<string>();
        cmsContent.targetExams.forEach((exam: any) => {
          exam.subcategories?.forEach((sub: any) => {
            sub.sets?.forEach((s: any) => {
              cmsSetIds.add(s.id);
            });
          });
        });

        const finalSets = updated.filter(set => {
          if (set.id.startsWith("custom-") && !cmsSetIds.has(set.id)) {
            changed = true;
            return false;
          }
          return true;
        });

        return changed ? finalSets : prevSets;
      });
    }
  }, [cmsContent]);

  useEffect(() => {
    localStorage.setItem("nepmed_bookmarks", JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    // Independent questions are managed in DB, no need to sync entire array to server here
  }, [independentQuestions]);

  useEffect(() => {
    localStorage.setItem("nepmed_user_draft_questions", JSON.stringify(userDraftQuestions));
    // Save to server
    fetch("/api/admin/draft-questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userDraftQuestions)
    }).catch(err => console.error("Failed to save draft questions to server:", err));
  }, [userDraftQuestions]);

  // Lock body scroll when sidebar is open
  useEffect(() => {
    if (isSidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isSidebarOpen]);

  // 3. Action Handlers
  const handleLoginSuccess = (profile: UserProfile, preferredExam?: string) => {
    setProgressList([]);
    setShowLogin(false);
    setUserProfile(profile);
    if (preferredExam) {
      setTargetExam(preferredExam);
    }
    navigate("/dashboard");
  };

  const handleLogout = async () => {
    const token = localStorage.getItem("nepmed_auth_token");
    if (token) {
      fetch("/api/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        }
      }).catch((err) => {
        console.error("Failed to sign out from backend:", err);
      });
      localStorage.removeItem("nepmed_auth_token");
    }

    setUserProfile({
      id: "",
      email: "",
      name: "",
      avatarUrl: "",
      role: "",
      isLoggedIn: false,
      purchasedSetIds: []
    });
    navigate("/login");
    setActiveSetId(null);
    setProgressList([]);
  };

  const handleToggleBookmark = (question: Question, setName: string, examType: string, setId: string) => {
    const exists = bookmarks.some(b => b.questionId === question.id);
    if (exists) {
      setBookmarks(bookmarks.filter(b => b.questionId !== question.id));
    } else {
      const newBookmark: BookmarkedQuestion = {
        questionId: question.id,
        questionText: question.questionText,
        options: question.options,
        correctOptionIndex: question.correctOptionIndex,
        explanation: question.explanation,
        setId,
        setName,
        examType,
        bookmarkedAt: new Date().toISOString()
      };
      setBookmarks([...bookmarks, newBookmark]);
    }
  };

  const handleRemoveBookmark = (qId: string) => {
    setBookmarks(bookmarks.filter(b => b.questionId !== qId));
  };

  const handleUnlockSet = (setId: string) => {
    setUserProfile(prev => ({
      ...prev,
      purchasedSetIds: [...prev.purchasedSetIds, setId]
    }));
  };

  const handleSubscribe = (examType: string, planDays: number, price: number) => {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + planDays);

    setUserProfile(prev => ({
      ...prev,
      subscription: {
        examType,
        expiresAt: expiresAt.toISOString()
      }
    }));
  };

  const handleSelectSetFromBookmarks = (setId: string) => {
    const set = allSets.find(s => s.id === setId);
    if (set) {
      setTargetExam(set.examType);
      setActiveSetId(setId);
      navigate("/dashboard");
    }
  };

  // 4. Content Selector
  const renderMainContent = () => {
    if (pagesLoading && activeScreen !== "admin" && activeScreen !== "custom_admin") {
      return (
        <div className="p-8 text-center text-xs font-semibold text-portal-muted">
          Loading navigation settings...
        </div>
      );
    }

    if (activeScreen === "route_blocked" || routeResolution.isBlocked) {
      return (
        <div className="max-w-xl mx-auto p-6 mt-10">
          <div className="bg-portal-surface border border-portal-border rounded-2xl p-6 text-center space-y-3 shadow-sm">
            <h1 className="text-lg font-bold text-portal-text">Page Unavailable</h1>
            <p className="text-sm text-portal-muted">
              This section (<span className="font-mono">{location.pathname}</span>) is currently inactive and cannot be accessed.
            </p>
            {firstActiveRoute && (
              <button
                type="button"
                onClick={() => navigate(firstActiveRoute)}
                className="inline-flex items-center justify-center rounded-xl bg-portal-brand px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Go to Available Page
              </button>
            )}
          </div>
        </div>
      );
    }

    if (activeScreen === "bookmarks") {
      return (
        <BookmarksView 
          bookmarks={bookmarks}
          onRemoveBookmark={handleRemoveBookmark}
          onSelectSet={handleSelectSetFromBookmarks}
        />
      );
    }

    if (activeScreen === "history" && !timedAttemptId) {
      return (
        <TestHistoryView
          progressList={progressList}
          isLoading={historyLoading}
          loadError={historyError}
          onRetry={refreshHistory}
          allSets={allSets}
          onSelectSet={(setId) => {
            const matchSet = allSets.find(s => s.id === setId);
            if (matchSet) {
              setTargetExam(matchSet.examType);
            }
            setActiveSetId(setId);
            navigate("/dashboard");
          }}
          onReviewTimedExam={(id) => {
            setActiveSetId(null);
            const search = new URLSearchParams(location.search);
            search.set("timedAttempt", id);
            navigate({ pathname: location.pathname, search: `?${search}` });
          }}
          onNavigateToDashboard={() => navigate("/dashboard")}
        />
      );
    }

    if (activeScreen === "leaderboard") {
      return (
        <LeaderboardView 
          userProfile={userProfile}
          progressList={progressList}
          cmsContent={cmsContent}
          onNavigateToDashboard={() => navigate("/dashboard")}
        />
      );
    }

    if (activeScreen === "admin") {
      return (
        <AdminPanel 
          allSets={allSets}
          onSaveSets={setAllSets}
          independentQuestions={independentQuestions}
          onSaveIndependentQuestions={setIndependentQuestions}
          userDraftQuestions={userDraftQuestions}
          onSaveUserDraftQuestions={setUserDraftQuestions}
          targetExam={targetExam}
          cmsContent={cmsContent}
          onSaveCMSContent={handleSaveCMSContent}
        />
      );
    }

    if (activeScreen === "custom_admin") {
      return (
        <LocalErrorBoundary>
          <CustomAdminPanel 
            allSets={allSets}
            areSetsLoading={areSetsLoading}
            onSaveSets={setAllSets}
            independentQuestions={independentQuestions}
            onSaveIndependentQuestions={setIndependentQuestions}
            userDraftQuestions={userDraftQuestions}
            onSaveUserDraftQuestions={setUserDraftQuestions}
            targetExam={targetExam}
            cmsContent={cmsContent}
            onSaveCMSContent={handleSaveCMSContent}
            dbExams={dbExams}
            onExamsChange={setDbExams}
            pageSettings={pageSettings}
          />
        </LocalErrorBoundary>
      );
    }

    if (activeScreen === "forum") {
      return (
        <ForumView />
      );
    }

    if (activeScreen === "subscription") {
      return (
        <SubscriptionView 
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          cmsContent={cmsContent}
        />
      );
    }

    if (activeScreen === "refer_earn") {
      return (
        <ReferEarnView 
          userProfile={userProfile}
          setUserProfile={setUserProfile}
          cmsContent={cmsContent}
        />
      );
    }

    if (activeScreen === "about") {
      return (
        <AboutUsView 
          userProfile={userProfile} 
          cmsContent={cmsContent}
          dbTeams={dbTeams}
          siteSettings={siteSettings}
        />
      );
    }

    if (activeScreen === "custom_page") {
      const currentSlug = location.pathname.replace(/^\/+/, "");
      const matchedPage = pages.find(
        (p) => p.slug !== "landing-page" && p.slug !== "user-dashboard" && p.slug === currentSlug
      );
      const matchedNav = (cmsContent.sidebarItems || []).find(
        (item) => (item.route || `/${item.id}`).trim() === location.pathname
      );
      const pageData = matchedPage ? pageObject(matchedPage.content) : null;
      const pageEntries = pageData
        ? Object.entries(pageData).filter(([, val]) => typeof val === "string" || typeof val === "number")
        : [];

      return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
          <div className="bg-portal-surface border border-portal-border rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-portal-border pb-4">
              <div>
                <h1 className="text-xl font-bold text-portal-text">
                  {matchedPage?.title || matchedNav?.label || "Custom Page"}
                </h1>
                <p className="text-xs text-portal-muted mt-1 font-mono">{location.pathname}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="text-xs font-semibold text-portal-brand hover:underline cursor-pointer"
              >
                Back to Dashboard
              </button>
            </div>

            {pageEntries.length > 0 ? (
              <div className="space-y-4">
                {pageEntries.map(([key, val]) => (
                  <div key={key} className="space-y-1">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-portal-muted">
                      {key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ")}
                    </h2>
                    <p className="text-sm text-portal-text whitespace-pre-line">{String(val)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-portal-muted">
                This route is active in your sidebar navigation. Add content for slug{" "}
                <span className="font-mono text-portal-text">{currentSlug}</span> under Admin → Pages to customize what appears here.
              </p>
            )}
          </div>
        </div>
      );
    }

    if (customWorkoutSet) {
      return (
        <PracticeSession
          key={customWorkoutSet.id}
          set={customWorkoutSet}
          isSubjectPractice
          bookmarks={bookmarks}
          onToggleBookmark={handleToggleBookmark}
          onHistoryChanged={refreshHistory}
          onExit={() => {
            setCustomWorkoutSet(null);
            setCustomWorkoutMode(null);
          }}
          onAskGeminiTutor={setActiveTutorQuestion}
          initialMode={customWorkoutMode || undefined}
          userEmail={userProfile.email}
        />
      );
    }

    if (activeScreen === "practice") {
      return (
        <PracticeView 
          allSets={allSets}
          targetExam={targetExam}
          independentQuestions={independentQuestions}
          userDraftQuestions={userDraftQuestions}
          setUserDraftQuestions={setUserDraftQuestions}
          onSaveSets={setAllSets}
          cmsContent={cmsContent}
          dbExams={dbExams}
          dbSubjects={dbSubjects}
          dbTopics={dbTopics}
          onStartCustomSession={(customSet, mode) => {
            setCustomWorkoutSet(customSet);
            setCustomWorkoutMode(mode);
          }}
        />
      );
    }

    const activeSet = allSets.find(set => set.id === activeSetId);
    const lockedSet = activeSet && !canOpenPaper(activeSet, userProfile) ? activeSet : null;
    if ((activeScreen === "set_practice" || activeScreen === "dashboard" || activeScreen === "history")
      && ((activeSet && !lockedSet) || timedAttemptId)) {
      return (
        <PracticeSession
          key={activeSet ? `set-${activeSet.id}` : `timed-${timedAttemptId}`}
          set={activeSet}
          timedAttemptId={timedAttemptId}
          onTimedAttemptOpened={(id) => {
            const search = new URLSearchParams(location.search);
            search.set("timedAttempt", id);
            navigate({ pathname: location.pathname, search: `?${search}` }, { replace: true });
          }}
          bookmarks={bookmarks}
          onToggleBookmark={handleToggleBookmark}
          onHistoryChanged={refreshHistory}
          onExit={() => {
            setActiveSetId(null);
            if (timedAttemptId) {
              const search = new URLSearchParams(location.search);
              search.delete("timedAttempt");
              navigate({ pathname: location.pathname, search: search.size ? `?${search}` : "" }, { replace: true });
            }
          }}
          onAskGeminiTutor={setActiveTutorQuestion}
          userEmail={userProfile.email}
        />
      );
    }

    if (activeScreen === "set_practice" || lockedSet) {
      return (
        <ExamSpecificView
          targetExam={lockedSet?.examType ?? targetExam}
          allSets={lockedSet ? [lockedSet] : allSets}
          userProfile={userProfile}
          onUnlockSet={handleUnlockSet}
          onSubscribe={handleSubscribe}
          onSelectSet={setActiveSetId}
          onBack={() => lockedSet ? setActiveSetId(null) : navigate("/dashboard")}
          cmsContent={cmsContent}
          dbExams={dbExams}
        />
      );
    }

    // Default dashboard layout
    return (
      <DashboardView
        key={targetExam}
        userProfile={userProfile}
        loading={areSetsLoading}
        historyLoading={historyLoading}
        paperLoadFailed={paperLoadFailed}
        historyError={historyError}
        onRetryHistory={refreshHistory}
        onReviewTimedExam={id => navigate({ pathname: location.pathname, search: `?timedAttempt=${id}` })}
        targetExam={targetExam}
        progressList={progressList}
        allSets={allSets}
        onSelectExamPage={() => {
          navigate("/set_practice");
        }}
        onSelectSet={(setId) => {
          navigate("/set_practice");
          setActiveSetId(setId);
        }}
        onSelectSubjectPractice={() => {
          navigate("/practice");
        }}
        onViewHistory={() => {
          navigate("/history");
        }}
        userName={userProfile.name}
        cmsContent={cmsContent}
        dbExams={dbExams}
      />
    );
  };

  // Direct Admin Portal Gating (completely separate from student portal)
  const isLoginPage = location.pathname === "/admin/login";
  const isAdminPath = location.pathname.startsWith("/admin");

  if (isLoginPage) {
    const handleAdminLoginSuccess = (profile: UserProfile) => {
      setUserProfile(profile);
    };
    return (
      <AdminLoginScreen onLoginSuccess={handleAdminLoginSuccess} siteSettings={siteSettings} />
    );
  }

  if (isAdminPath) {
    const isAdmin = userProfile.isLoggedIn && userProfile.role === "admin";
    if (!isAdmin) {
      navigate("/admin/login");
      return (
        <div className="min-h-screen bg-slate-955 flex flex-col items-center justify-center text-xs text-slate-500 font-mono gap-2">
          <span>Redirecting to admin login portal...</span>
        </div>
      );
    }
    return (
      <CustomAdminPanel 
        allSets={allSets}
        areSetsLoading={areSetsLoading}
        onSaveSets={setAllSets}
        independentQuestions={independentQuestions}
        onSaveIndependentQuestions={setIndependentQuestions}
        userDraftQuestions={userDraftQuestions}
        onSaveUserDraftQuestions={setUserDraftQuestions}
        targetExam={targetExam}
        cmsContent={cmsContent}
        onSaveCMSContent={handleSaveCMSContent}
        onLogout={handleLogout}
        dbExams={dbExams}
        onExamsChange={setDbExams}
        pageSettings={pageSettings}
        dbSubjects={dbSubjects}
        dbTopics={dbTopics}
        theme={theme}
        setTheme={setTheme}
        siteSettings={siteSettings}
        onSettingsSaved={setSiteSettings}
      />
    );
  }

  // If user is not logged in, show LandingPage or LoginScreen
  if (!userProfile.isLoggedIn) {
    if (showLogin) {
      return <LoginScreen onLoginSuccess={handleLoginSuccess} cmsContent={cmsContent} dbExams={dbExams} siteSettings={siteSettings} />;
    }
    return (
      <LandingPage 
        pageContent={landingOverrides}
        pages={pages}
        pageAvailable={Boolean(landingPage)}
        pageLoading={pagesLoading}
        onReload={loadPages}
        dbExams={dbExams}
        dbPackages={dbPackages}
        dbTeams={dbTeams}
        dbSubjects={dbSubjects}
        allSets={allSets}
        siteSettings={siteSettings}
        onLoginClick={() => setShowLogin(true)}
        onSignUpClick={() => setShowLogin(true)}
        darkMode={theme === "dark"}
 onToggleTheme={() => {
                setTheme(prev => {
                  const next = prev === "dark" ? "light" : "dark";
                  localStorage.setItem("nepmed_theme", next);
                  return next;
                });
              }}      />

      
    );
  }

  return (
    <div className="student-portal h-dvh overflow-hidden bg-portal-canvas text-portal-text flex flex-col lg:flex-row font-sans">
      
      {/* Sidebar Layout */}
      <Sidebar 
        userProfile={userProfile}
        activeScreen={activeScreen}
        currentPath={location.pathname}
        setActiveScreen={(scr) => {
          navigate("/" + scr);
          setActiveSetId(null);
        }}
        onNavigateRoute={(route) => {
          const normalized = route.startsWith("/") ? route : `/${route}`;
          navigate(normalized);
          setActiveSetId(null);
        }}
        targetExam={targetExam}
        setTargetExam={(exam) => {
          setTargetExam(exam);
          setActiveSetId(null);
        }}
        onLogout={handleLogout}
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        onEditProfile={() => setShowSettingsModal(true)}
        cmsContent={cmsContent}
        dbExams={dbExams}
        pages={pages}
        siteSettings={siteSettings}
      />

      {/* Main Content Pane */}
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto relative bg-portal-canvas">
        
        {/* Unified Responsive Header */}
        <div className="bg-portal-surface border-b border-portal-border px-3 sm:px-4 lg:px-5 py-2.5 sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3 shadow-sm">
          
          {/* Left section: Sidebar Hamburger (Mobile only) + Brand/App label */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-portal-muted hover:text-portal-text transition-colors cursor-pointer shrink-0"
              aria-label="Toggle Sidebar"
            >
              <Menu className="w-5.5 h-5.5" />
            </button>
            <div className="lg:hidden flex items-center gap-1.5 min-w-0">
              {resolveSettingAssetUrl(siteSettings?.logo) && !mobileLogoError ? (
                <img
                  src={resolveSettingAssetUrl(siteSettings?.logo) || ""}
                  alt={`${cmsContent.brandName} logo`}
                  className="size-5 object-contain rounded-sm shrink-0"
                  onError={() => setMobileLogoError(true)}
                />
              ) : (
                <Stethoscope className="w-4.5 h-4.5 text-portal-brand shrink-0" />
              )}
              <span className="font-extrabold text-portal-text text-sm tracking-tight truncate">{cmsContent.brandName}</span>
            </div>
            
          </div>

          {/* Center Section: Responsive Search Bar */}
          <div className="relative order-last basis-full sm:order-none sm:min-w-0 sm:flex-1 sm:max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-portal-muted" />
              <input
                type="text"
                placeholder="Search practice papers..."
                aria-label="Search practice papers"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(true);
                }}
                onFocus={() => setShowSearchResults(true)}
                className="w-full bg-portal-inset text-portal-text placeholder:text-portal-muted text-sm pl-9 pr-8 min-h-10 rounded-xl border border-portal-control focus:outline-none focus:border-portal-brand focus:ring-1 focus:ring-portal-brand/20 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-2.5 text-portal-muted hover:text-portal-text text-xs font-bold"
                >
                  ×
                </button>
              )}
            </div>

            {/* Floating Search Results */}
            {showSearchResults && searchQuery && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowSearchResults(false)}
                />
                <div className="absolute top-full left-0 right-0 mt-2 bg-portal-surface border border-portal-border rounded-xl shadow-2xl z-50 max-h-80 overflow-y-auto divide-y divide-portal-border">
                  {allSets.filter(s => 
                    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    s.examType.toLowerCase().includes(searchQuery.toLowerCase())
                  ).length > 0 ? (
                    allSets
                      .filter(s => 
                        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        s.examType.toLowerCase().includes(searchQuery.toLowerCase())
                      )
                      .map((set) => (
                        <button
                          key={set.id}
                          onClick={() => {
                            setTargetExam(set.examType);
                            setActiveSetId(set.id);
                            navigate("/dashboard");
                            setSearchQuery("");
                            setShowSearchResults(false);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-portal-hover transition-colors flex justify-between items-center group cursor-pointer"
                        >
                          <div>
                            <p className="text-xs font-bold text-portal-text group-hover:text-portal-brand transition-colors">
                              {set.title}
                            </p>
                            <span className="text-xs text-portal-muted font-semibold mt-0.5 inline-block uppercase tracking-wider">
                              {set.examType.toUpperCase()} • {set.questionCount ?? set.questions.length} Questions
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 text-portal-muted group-hover:text-portal-brand group-hover:translate-x-0.5 transition-all" />
                        </button>
                      ))
                  ) : (
                    <div className="p-4 text-center text-xs text-portal-muted">
                      No matching question papers found
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Section: Theme Toggle and Profile Menu */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            
            {/* Theme Toggle Button */}
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="min-h-10 min-w-10 rounded-xl bg-portal-surface hover:bg-portal-hover border border-portal-control text-portal-muted hover:text-portal-text transition-colors cursor-pointer flex items-center justify-center"
              aria-label="Toggle Theme"
            >
              {theme === "dark" ? <Sun className="w-5 h-5 text-portal-accent" /> : <Moon className="w-5 h-5 text-portal-secondary" />}
            </button>

            {/* Profile Dropdown Component */}
            <div className="relative">
              <button
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                aria-label="Profile menu"
                aria-expanded={showProfileDropdown}
                className="flex items-center gap-2 min-h-10 bg-portal-surface hover:bg-portal-hover border border-portal-control px-2.5 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                <div className="w-6 h-6 rounded-lg bg-portal-brand/10 border border-portal-brand/25 text-portal-brand flex items-center justify-center text-xs font-black">
                  {userProfile.name ? userProfile.name.charAt(0).toUpperCase() : "U"}
                </div>
                <span className="hidden md:inline text-xs font-bold text-portal-secondary">
                  {userProfile.name || "Candidate"}
                </span>
              </button>

              {/* Profile Dropdown Local Popup */}
              {showProfileDropdown && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setShowProfileDropdown(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 bg-portal-surface border border-portal-border rounded-xl shadow-2xl z-50 py-1.5 divide-y divide-portal-border">
                    <div className="px-4 py-2.5">
                      <p className="text-xs font-bold text-portal-text truncate">{userProfile.name || "Candidate"}</p>
                      <p className="text-xs text-portal-muted truncate mt-0.5">{userProfile.email || "student@nepmed.edu"}</p>
                      {(userProfile.age || userProfile.sex) && (
                        <p className="text-xs text-portal-brand font-extrabold mt-1.5 uppercase tracking-wider bg-portal-brand/10 px-2 py-0.5 rounded border border-portal-brand/20 inline-block">
                          {userProfile.sex || "Male"} • Age {userProfile.age || "N/A"}
                        </p>
                      )}
                    </div>

                    <div className="py-1">
                      {/* Theme Toggle Button */}
                      <button
                        onClick={() => {
                          setTheme(theme === "dark" ? "light" : "dark");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-4 min-h-10 py-2 hover:bg-portal-hover text-portal-secondary hover:text-portal-text text-xs font-medium flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          {theme === "dark" ? <Sun className="w-4 h-4 text-portal-accent" /> : <Moon className="w-4 h-4 text-portal-secondary" />}
                          <span>Toggle {theme === "dark" ? "Light" : "Dark"} Theme</span>
                        </span>
                        <span className="text-xs font-bold uppercase text-portal-muted bg-portal-inset px-1.5 py-0.5 rounded border border-portal-border">
                          {theme === "dark" ? "light" : "dark"}
                        </span>
                      </button>

                      {/* Profile Settings Button */}
                      <button
                        onClick={() => {
                          setShowSettingsModal(true);
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-4 min-h-10 py-2 hover:bg-portal-hover text-portal-secondary hover:text-portal-text text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-portal-brand" />
                        <span>Profile Settings</span>
                      </button>
                    </div>

                    <div className="py-1">
                      {/* Signout Button */}
                      <button
                        onClick={() => {
                          handleLogout();
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-4 min-h-10 py-2 hover:bg-portal-danger/10 text-portal-danger text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

          </div>
        </div>

        {/* Profile Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm">
            <div className="bg-portal-surface border border-portal-border w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5 text-portal-text">
              <div className="flex justify-between items-center pb-2 border-b border-portal-border">
                <h3 className="text-lg font-bold text-portal-text flex items-center gap-2">
                  <User className="w-5 h-5 text-portal-brand" />
                  Profile Settings
                </h3>
                <button 
                  onClick={() => setShowSettingsModal(false)}
                  aria-label="Close profile settings"
                  className="text-portal-muted hover:text-portal-text text-lg font-bold cursor-pointer"
                >
                  ×
                </button>
              </div>

              <div className="space-y-4">
                {/* Name field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-portal-muted block">Candidate Full Name</label>
                  <input 
                    type="text" 
                    value={profileFormName} 
                    onChange={(e) => setProfileFormName(e.target.value)}
                    placeholder="Enter full name"
                    className="w-full bg-portal-inset text-portal-text text-xs px-3.5 py-2.5 rounded-xl border border-portal-control placeholder:text-portal-muted focus:border-portal-brand transition-colors"
                  />
                </div>

                {/* Age field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-portal-muted block">Age</label>
                  <input 
                    type="number" 
                    value={profileFormAge} 
                    onChange={(e) => setProfileFormAge(e.target.value)}
                    placeholder="Enter age (e.g. 24)"
                    className="w-full bg-portal-inset text-portal-text text-xs px-3.5 py-2.5 rounded-xl border border-portal-control placeholder:text-portal-muted focus:border-portal-brand transition-colors"
                  />
                </div>

                {/* Sex field */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-portal-muted block">Gender / Sex</label>
                  <select 
                    value={profileFormSex} 
                    onChange={(e) => setProfileFormSex(e.target.value)}
                    className="w-full bg-portal-inset text-portal-text text-xs px-3.5 py-2.5 rounded-xl border border-portal-control focus:border-portal-brand transition-colors cursor-pointer"
                  >
                    <option value="Male" className="bg-portal-surface text-portal-text">Male</option>
                    <option value="Female" className="bg-portal-surface text-portal-text">Female</option>
                    <option value="Other" className="bg-portal-surface text-portal-text">Other</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2 gap-2">
                <button
                  onClick={() => setShowSettingsModal(false)}
                  className="bg-portal-inset hover:bg-portal-hover text-portal-text text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors cursor-pointer border border-portal-border"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setUserProfile(prev => ({
                      ...prev,
                      name: profileFormName,
                      age: profileFormAge,
                      sex: profileFormSex
                    }));
                    setShowSettingsModal(false);
                  }}
                  className="portal-primary-button font-bold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-lg shadow-emerald-500/10"
                >
                  Save Profile Changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Section Injection */}
        <div className="pb-16 landscape:pb-8 lg:pb-8 flex flex-col justify-between min-h-[calc(100vh-80px)]">
          <div>
            {renderMainContent()}
          </div>

          {/* Elegant small copyright reserve centered footer */}
          <footer className="mt-12 pt-6 border-t border-portal-border text-center pb-4">
            <p className="text-xs text-portal-muted font-sans tracking-wide">
              © {new Date().getFullYear()} {cmsContent.brandName}. All rights reserved.
            </p>
          </footer>
        </div>
      </main>

      {/* Slide-over Modal for AI Medical Tutor */}
      <AITutorModal 
        question={activeTutorQuestion}
        onClose={() => setActiveTutorQuestion(null)}
      />

      {/* Elegant Cookie Consent Banner */}
      {!cookieAccepted && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-sm bg-portal-surface border border-portal-border p-4 rounded-xl shadow-2xl z-[150] flex flex-col gap-3">
          <div>
            <p className="text-xs font-bold text-portal-text">🍪 Cookie & Progress Acceptance</p>
            <p className="text-xs text-portal-muted mt-1 leading-relaxed">
              We use cookies and local cache storage to securely persist your progress history, bookmarks, session statistics, and account state offline.
            </p>
          </div>
          <div className="flex justify-end gap-2 text-xs">
            <button 
              onClick={handleAcceptCookies}
              className="portal-primary-button font-black px-4 py-1.5 rounded-lg transition-all cursor-pointer shadow-lg shadow-emerald-500/10 text-xs"
            >
              I Accept Cookies
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
