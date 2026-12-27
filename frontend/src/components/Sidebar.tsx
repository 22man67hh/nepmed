/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { 
  LayoutDashboard, 
  BookOpen, 
  Bookmark, 
  Settings, 
  LogOut, 
  Menu, 
  X, 
  Stethoscope, 
  GraduationCap, 
  ShieldAlert, 
  FolderLock,
  History,
  Trophy,
  MessageSquare,
  Info,
  Dumbbell,
  CreditCard,
  Gift,
  Sliders,
  FileText,
  ExternalLink
} from "lucide-react";
import { UserProfile, CMSContent, Exam } from "../types";
import { fetchPages, pageObject, type PageRecord } from "../pageContent";
import ExamImage from "./ExamImage";
import { resolveSettingAssetUrl, type SiteSettings } from "../siteSettings";

type PortalScreen =
  | "dashboard"
  | "bookmarks"
  | "admin"
  | "custom_admin"
  | "history"
  | "leaderboard"
  | "forum"
  | "about"
  | "practice"
  | "set_practice"
  | "subscription"
  | "refer_earn"
  | "custom_page"
  | "route_blocked";

interface SidebarProps {
  userProfile: UserProfile;
  activeScreen: PortalScreen;
  setActiveScreen: (screen: PortalScreen) => void;
  targetExam: string;
  setTargetExam: (exam: string) => void;
  onLogout: () => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (isOpen: boolean) => void;
  onEditProfile?: () => void;
  cmsContent: CMSContent;
  dbExams?: Exam[];
  pages?: PageRecord[];
  currentPath?: string;
  onNavigateRoute?: (route: string) => void;
  siteSettings?: SiteSettings | null;
}

export default function Sidebar({
  userProfile,
  activeScreen,
  setActiveScreen,
  targetExam,
  setTargetExam,
  onLogout,
  isSidebarOpen,
  setIsSidebarOpen,
  onEditProfile,
  cmsContent,
  dbExams: dbExamsProp = [],
  pages: pagesProp,
  currentPath,
  onNavigateRoute,
  siteSettings
}: SidebarProps) {
  const [logoError, setLogoError] = React.useState(false);
  const siteLogoUrl = resolveSettingAssetUrl(siteSettings?.logo);
  const brandName = siteSettings?.name?.trim() || cmsContent.brandName;
  React.useEffect(() => { setLogoError(false); }, [siteLogoUrl]);
  const [dbExams, setDbExams] = React.useState<Exam[]>(dbExamsProp);
  const [fetchedPages, setFetchedPages] = React.useState<PageRecord[]>([]);
  const examImage = dbExams.find(exam => (exam.slug || exam.code) === targetExam || String(exam.id) === targetExam)?.image;

  React.useEffect(() => {
    if (pagesProp !== undefined) return;
    const controller = new AbortController();
    fetchPages(controller.signal)
      .then(records => {
        if (!controller.signal.aborted) {
          setFetchedPages(records);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          console.error("Failed to load page settings in sidebar:", err);
        }
      });
    return () => controller.abort();
  }, [pagesProp]);

  React.useEffect(() => {
    if (dbExamsProp && dbExamsProp.length > 0) {
      setDbExams(dbExamsProp);
    }
  }, [dbExamsProp]);

  React.useEffect(() => {
    if (dbExams.length === 0) {
      fetch("/api/exams")
        .then(res => res.json())
        .then(data => {
          if (data.status && Array.isArray(data.exams)) {
            setDbExams(data.exams);
          }
        })
        .catch(err => console.error("Failed to load exams in sidebar:", err));
    }
  }, [dbExams]);

  const examOptions = React.useMemo(() => {
    if (dbExams.length > 0) {
      return dbExams.map(exam => ({
        value: exam.slug || exam.code || String(exam.id),
        label: exam.name
      }));
    }
    return [
      { value: "mec-ug", label: "MEC-UG (Undergraduate)" },
      { value: "mec-pg", label: "MEC-PG (Postgraduate)" },
      { value: "nmcle", label: "NMCLE (Licensing Exam)" },
      { value: "ku-mcq", label: "KU MCQ (Kathmandu Univ)" },
      { value: "loksewa", label: "Loksewa Medical Exam" }
    ];
  }, [dbExams]);

  const sortedItems = React.useMemo(() => {
    const defaultItems = [
      { id: "dashboard", label: cmsContent.sidebarLabels?.dashboard || "Dashboard", route: "/dashboard", enabled: true, order: 1 },
      { id: "set_practice", label: cmsContent.sidebarLabels?.set_practice || "Set wise Practice", route: "/set_practice", enabled: true, order: 2 },
      { id: "practice", label: cmsContent.sidebarLabels?.practice || "Subject Wise Practice", route: "/practice", enabled: true, order: 3 },
      { id: "bookmarks", label: cmsContent.sidebarLabels?.bookmarks || "Saved Questions", route: "/bookmarks", enabled: true, order: 4 },
      { id: "history", label: cmsContent.sidebarLabels?.history || "My Report", route: "/history", enabled: true, order: 5 },
      { id: "leaderboard", label: cmsContent.sidebarLabels?.leaderboard || "Leaderboard", route: "/leaderboard", enabled: true, order: 6 },
      { id: "forum", label: cmsContent.sidebarLabels?.forum || "Discussion Forum", route: "/forum", enabled: true, order: 7 },
      { id: "subscription", label: cmsContent.sidebarLabels?.subscription || "Premium Subscription", route: "/subscription", enabled: false, order: 8 },
      { id: "refer_earn", label: cmsContent.sidebarLabels?.refer_earn || "Refer & Earn", route: "/refer_earn", enabled: true, order: 9 },
      { id: "about", label: cmsContent.sidebarLabels?.about || "About Us & Support", route: "/about", enabled: true, order: 10 }
    ];

    const activePages = pagesProp ?? fetchedPages;
    const dashboardPage = activePages.find(page => page.slug === "user-dashboard");
    const pageSidebarRaw = pageObject(dashboardPage?.content).sidebarItems;
    const pageSidebarItems = Array.isArray(pageSidebarRaw)
      ? pageSidebarRaw
          .filter((item): item is Record<string, any> => Boolean(item && typeof item === "object"))
          .map((item, idx) => ({
            id: String(item.id || `nav-${idx + 1}`),
            label: String(item.label || item.id || ""),
            route: typeof item.route === "string" && item.route.trim() ? item.route.trim() : `/${String(item.id || "")}`,
            enabled: item.enabled !== false,
            order: typeof item.order === "number" ? item.order : idx + 1
          }))
      : null;

    const configuredItems = pageSidebarItems !== null
      ? pageSidebarItems.filter(item => item.id !== "admin")
      : cmsContent.sidebarItems && cmsContent.sidebarItems.length > 0
      ? cmsContent.sidebarItems.filter(item => item.id !== "admin")
      : defaultItems;

    return [...configuredItems]
      .filter(item => item.enabled !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }, [pagesProp, fetchedPages, cmsContent.sidebarItems, cmsContent.sidebarLabels]);

  const handleExamChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setTargetExam(e.target.value);
    const dashboardItem = sortedItems.find(item => item.id === "dashboard");
    const fallbackItem = sortedItems.find(item => !/^https?:\/\//i.test((item.route || `/${item.id}`).trim()));
    const targetItem = dashboardItem || fallbackItem;
    if (!targetItem) return;
    const targetRoute = (targetItem.route || `/${targetItem.id}`).trim();
    const normalizedRoute = targetRoute.startsWith("/") ? targetRoute : `/${targetRoute}`;
    if (onNavigateRoute) {
      onNavigateRoute(normalizedRoute);
    } else {
      setActiveScreen((normalizedRoute.replace(/^\/+/, "") || "dashboard") as PortalScreen);
    }
  };

  return (
    <>
      {/* Sidebar Overlay for Mobile */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="lg:hidden fixed inset-0 bg-portal-scrim z-40"
        />
      )}

      {/* Actual Sidebar Panel */}
      <aside
        className={`fixed inset-y-0 left-0 lg:static z-50 w-64 bg-portal-surface border-r border-portal-border flex shrink-0 flex-col justify-between transition-transform duration-300 h-dvh ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex flex-col overflow-y-auto flex-1 px-4 py-6">
          {/* Logo with Close button for mobile inside the panel */}
          <div className="flex items-center justify-between mb-8 px-2">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm overflow-hidden shrink-0 ${siteLogoUrl && !logoError ? "bg-portal-surface border border-portal-border" : "bg-brand-700 text-[#fff]"}`}>
                {siteLogoUrl && !logoError ? (
                  <img
                    src={siteLogoUrl}
                    alt={`${brandName} logo`}
                    className="w-full h-full object-contain p-1"
                    onError={() => setLogoError(true)}
                  />
                ) : (
                  <Stethoscope className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-portal-text tracking-tight text-lg leading-tight truncate">
                  {brandName}
                </h2>
                <span className="text-portal-muted text-xs font-medium">Study Engine</span>
              </div>
            </div>
            {/* Mobile close button inside sidebar */}
            <button
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden text-portal-muted hover:text-portal-text p-1"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Target Exam Switcher */}
          <div className="mb-6 bg-portal-inset p-3 rounded-xl border border-portal-border">
            <label className="text-xs font-semibold text-portal-secondary mb-2 flex items-center gap-1">
              <ExamImage
                image={examImage}
                className="size-6 shrink-0 rounded object-cover"
                fallback={<GraduationCap className="w-3.5 h-3.5 text-portal-brand" />}
              />
              Target Exam
            </label>
            <select
              value={targetExam}
              onChange={handleExamChange}
              className="w-full bg-portal-surface border border-portal-control text-portal-text rounded-lg min-h-10 px-2.5 text-sm focus:border-portal-brand cursor-pointer"
            >
              {examOptions.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-portal-surface text-portal-secondary">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Main Navigation */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-portal-muted px-2 mb-2">Practice Menu</p>
            
            {sortedItems.map((item) => {
                const targetRoute = (item.route || `/${item.id}`).trim();
                const isExternal = /^https?:\/\//i.test(targetRoute);
                const normalizedInternalRoute = isExternal
                  ? targetRoute
                  : targetRoute.startsWith("/")
                  ? targetRoute
                  : `/${targetRoute}`;
                const routeSlug = normalizedInternalRoute.replace(/^\/+/, "");
                const isActive = !isExternal && (
                  (currentPath && currentPath === normalizedInternalRoute) ||
                  activeScreen === item.id ||
                  activeScreen === routeSlug
                );

                const getSidebarIcon = (id: string, slug: string) => {
                  const key = [id, slug].find(k =>
                    ["dashboard", "set_practice", "practice", "bookmarks", "history", "leaderboard", "forum", "subscription", "refer_earn", "about"].includes(k)
                  ) || id;
                  switch (key) {
                    case "dashboard": return <LayoutDashboard className="size-4.5 shrink-0" />;
                    case "set_practice": return <BookOpen className="size-4.5 shrink-0" />;
                    case "practice": return <Dumbbell className="size-4.5 shrink-0" />;
                    case "bookmarks": return <Bookmark className="size-4.5 shrink-0" />;
                    case "history": return <History className="size-4.5 shrink-0" />;
                    case "leaderboard": return <Trophy className="size-4.5 shrink-0" />;
                    case "forum": return <MessageSquare className="size-4.5 shrink-0" />;
                    case "subscription": return <CreditCard className="size-4.5 shrink-0" />;
                    case "refer_earn": return <Gift className="size-4.5 shrink-0" />;
                    case "about": return <Info className="size-4.5 shrink-0" />;
                    default: return <FileText className="size-4.5 shrink-0" />;
                  }
                };

                return (
                  <button
                    key={item.id}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => {
                      if (isExternal) {
                        window.open(targetRoute, "_blank", "noopener,noreferrer");
                      } else if (onNavigateRoute) {
                        onNavigateRoute(normalizedInternalRoute);
                      } else {
                        setActiveScreen((routeSlug || item.id) as PortalScreen);
                      }
                      setIsSidebarOpen(false);
                    }}
                    className={`relative w-full min-h-10 flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-portal-brand/10 text-portal-brand border border-portal-brand/25 before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-portal-brand"
                        : "text-portal-muted hover:bg-portal-hover hover:text-portal-text border border-transparent"
                    }`}
                  >
                    {getSidebarIcon(item.id, routeSlug)}
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {isExternal && (
                      <ExternalLink className="size-3.5 shrink-0 text-portal-muted" />
                    )}
                    {item.id === "forum" && (
                      <span className="text-[10px] font-semibold bg-portal-inset text-portal-secondary border border-portal-border px-1.5 py-0.5 rounded uppercase">Live</span>
                    )}
                  </button>
                );
              })}
          </div>

        </div>

        {/* Bottom User Area */}
        <div className="p-4 border-t border-portal-border bg-portal-inset space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={userProfile.avatarUrl || "https://api.dicebear.com/7.x/adventurer/svg?seed=nepmed"}
              alt="Avatar"
              className="w-10 h-10 rounded-full bg-portal-inset border border-portal-border shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-portal-text truncate leading-tight">
                {userProfile.name}
              </p>
              <p className="text-xs text-portal-muted truncate mt-0.5">
                {userProfile.email}
              </p>
              {(userProfile.sex || userProfile.age) && (
                <p className="text-xs text-portal-brand font-extrabold uppercase mt-1">
                  {userProfile.sex || "Male"} • Age {userProfile.age || "N/A"}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {onEditProfile && (
              <button
                onClick={onEditProfile}
                className="bg-portal-surface hover:bg-portal-inset text-portal-secondary font-medium min-h-10 py-1.5 px-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-portal-border"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}
            <button
              onClick={onLogout}
              className={`bg-portal-inset hover:bg-portal-hover text-portal-secondary font-medium min-h-10 py-1.5 px-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${!onEditProfile ? 'col-span-2' : ''}`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
