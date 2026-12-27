import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, ChartNoAxesCombined, GraduationCap, BookOpen, Tags, Database, FolderOpen, Files, ClipboardCheck, Flag, MessagesSquare, Users, Package, Receipt, PanelsTopLeft, UsersRound, Settings, Search } from "lucide-react";
import { useInsights, plainText } from "./insights";

export const navigation = [
  { title: "Overview", items: [
    ["dashboard", "Dashboard", LayoutDashboard], ["analytics", "Analytics", ChartNoAxesCombined]
  ] },
  { title: "Academics", items: [
    ["exams", "Exams", GraduationCap], ["subjects", "Subjects", BookOpen], ["topics", "Topics", Tags],
    ["global-questions", "Question bank", Database], ["questions", "Subject folders", FolderOpen], ["papers", "Question papers", Files]
  ] },
  { title: "Moderation", items: [
    ["review", "Review queue", ClipboardCheck], ["reports", "Flagged issues", Flag], ["forum-categories", "Forum categories", MessagesSquare]
  ] },
  { title: "Business", items: [
    ["students", "Students", Users], ["packages", "Premium packages", Package], ["transactions", "Transactions", Receipt]
  ] },
  { title: "Website", items: [
    ["cms", "Pages", PanelsTopLeft], ["teams", "Team members", UsersRound], ["settings", "Site settings", Settings]
  ] }
] as const;

export function AdminNavigation({ current, collapsed, select }: {
  current: string; collapsed: boolean; select: (tab: string) => void;
}) {
  return <nav aria-label="Administration" className="space-y-4 px-3 py-4">
    {navigation.map(group => <section key={group.title}>
      <h3 className={`mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#91a3ba] ${collapsed ? "md:hidden" : ""}`}>{group.title}</h3>
      {group.items.map(([id, label, Icon]) => <button key={id} title={label} aria-label={label}
        aria-current={current === id ? "page" : undefined}
        onClick={() => select(id)}
        className={`w-full flex items-center gap-3 border-l-2 px-3 py-2 text-[13px] text-left cursor-pointer ${collapsed ? "md:justify-center md:px-0" : ""} ${current === id ? "border-teal-400 bg-teal-400/15 text-teal-200 font-semibold" : "border-transparent text-[#c5d0e0] hover:bg-white/5"}`}>
        <Icon size={16} /><span className={collapsed ? "md:hidden" : ""}>{label}</span>
      </button>)}
    </section>)}
  </nav>;
}

interface Results {
  students: {id:number; name:string; email:string}[];
  papers: {id:number; title:string}[];
  questions: {id:number; title:string}[];
}

export function AdminSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const query = text.trim();
  const navigate = useNavigate();
  const { data, error } = useInsights<Results>(open && query ? "/search?q=" + encodeURIComponent(query) : null, 250);
  const rows = data ? [
    ...data.students.map(s => ["Student", s.name + " · " + s.email, "students?search=" + encodeURIComponent(s.email)]),
    ...data.papers.map(p => ["Paper", p.title, "mcq-editor/edit/" + p.id]),
    ...data.questions.map(q => ["Question", plainText(q.title), "global-questions?id=" + q.id])
  ] : [];
  return <div className="relative min-w-0 flex-1 max-w-md" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  }} onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
    <Search size={15} className="absolute top-2.5 left-3 text-portal-muted" />
    <input type="search" aria-label="Search students, questions and papers" maxLength={100}
      className="w-full h-9 border border-portal-border bg-portal-canvas pl-9 pr-3 text-[13px] rounded text-portal-text"
      placeholder="Search admin…" value={text}
      onFocus={() => setOpen(true)} onChange={e => { setText(e.target.value); setOpen(true); }} />
    {open && query && <div className="absolute right-0 top-10 w-full min-w-[min(65vw,320px)] max-h-[60vh] overflow-auto shadow-lg bg-portal-surface border border-portal-border p-2 text-sm">
      {error || (!data ? "Searching…" : !rows.length ? "No results" : rows.map(([type, label, path]) =>
        <button key={path} onClick={() => { setOpen(false); setText(""); navigate("/admin/" + path); }}
          className="block text-left w-full p-2 hover:bg-portal-hover truncate cursor-pointer">
          <span className="text-portal-muted text-xs mr-2">{type}</span>{label}
        </button>))}
    </div>}
  </div>;
}
