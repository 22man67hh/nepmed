import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronRight, ClipboardCheck, Database, Files, Flag, FolderInput, GraduationCap, Plus, Users } from "lucide-react";
import { dateLabel, money, plainText, useInsights } from "./insights";
import { Payment, PaymentStatus } from "./AdminDirectory";

type Group = { name: string | null; total: number };
type Day = { date: string; count: number; joined: number; completed: number };
interface Overview {
  students: number; questions: number; papers: number; active: number; registrations: number;
  attempts: number; revenue: number; subscriptions: number; series: Day[];
  boards: Group[]; subjects: Group[]; payments: Payment[];
  recent: { id: number; title: string; subject: string | null; created_at: string }[];
}

function Activity({ data }: { data: Overview }) {
  const [hover, setHover] = useState<number>();
  const series = data.series;
  const max = Math.ceil(Math.max(1, ...series.map(day => day.count)) / 4) * 4;
  const x = (i: number) => 100 * i / (series.length - 1);
  const y = (count: number) => 100 - count / max * 100;
  const points = series.map((d, i) => x(i) + "," + y(d.count)).join(" ");
  const index = hover ?? series.length - 1;
  const day = series[index] ?? series[series.length - 1];
  return <section className="admin-card p-5">
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <h2>Student activity</h2>
      <span className="text-xs text-portal-muted">{dateLabel(day.date)} · {day.count} active</span>
    </div>
    <div className="flex gap-x-5 gap-y-2 flex-wrap mt-4 text-xs text-portal-muted">
      {[[data.active, "Active students"], [data.registrations, "New students"], [data.attempts, "Timed exams completed"]].map(([n, label]) =>
        <div key={label}><strong className="block text-xl text-portal-text tabular-nums">{n.toLocaleString()}</strong>{label}</div>)}
    </div>
    <div className="relative h-36 ml-9 mr-3 mt-7 mb-7 focus-within:ring-1 focus-within:ring-portal-brand">
      {[0,1,2,3,4].map(i => <div key={i} style={{top: i * 25 + "%"}} className="absolute w-full border-t border-portal-border">
        <span className="absolute -translate-y-1/2 right-full pr-2 text-[10px] text-portal-muted">{(max * (4-i)/4).toLocaleString()}</span>
      </div>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute size-full text-portal-brand">
        <defs><linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".2"/><stop offset="1" stopColor="currentColor" stopOpacity=".02"/>
        </linearGradient></defs>
        <polygon points={`0,100 ${points} 100,100`} fill="url(#activity-fill)" />
        <polyline points={points} stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>
      </svg>
      {series.map((d,i) => <React.Fragment key={d.date}>
        {(series.length === 7 ? i % 2 === 0 : [0, 10, 20, 29].includes(i)) &&
          <span className="absolute top-full mt-2 -translate-x-1/2 text-[10px] text-portal-muted whitespace-nowrap" style={{left:x(i)+"%"}}>{dateLabel(d.date).slice(0,-5)}</span>}
        {(i === index || series.length === 7) && <span className="absolute size-2 bg-portal-brand border border-portal-surface rounded-full -translate-x-1/2 -translate-y-1/2" style={{left:x(i)+"%",top:y(d.count)+"%"}} />}
      </React.Fragment>)}
      <input type="range" min="0" max={series.length-1} value={index}
        aria-label="Daily active students" aria-valuetext={dateLabel(day.date) + ": " + day.count}
        onChange={e => setHover(Number(e.target.value))} onPointerMove={e => {
          const rect = e.currentTarget.getBoundingClientRect();
          setHover(Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left)/rect.width)) * (series.length-1)));
        }} onPointerLeave={() => setHover(undefined)}
        className="absolute inset-0 size-full opacity-0 cursor-crosshair" />
    </div>
    <p className="text-[11px] text-portal-muted mt-9">Active students answered a question or completed a timed exam.</p>
  </section>;
}

function Distribution({ title, rows }: {title: string; rows: Group[]}) {
  const max = Math.max(1, ...rows.map(row => row.total));
  return <section className="admin-card p-5">
    <h2>{title}</h2>
    <div className="mt-4 space-y-3 max-h-72 overflow-auto">
      {rows.length === 0 && <p>No records yet.</p>}
      {rows.map((row, i) => <div key={i}>
        <div className="flex justify-between gap-3 mb-1"><span>{row.name || "Unassigned"}</span><span className="tabular-nums">{row.total}</span></div>
        <div className="h-1.5 bg-portal-inset"><div className="h-full bg-teal-600" style={{width: 100 * row.total / max + "%"}} /></div>
      </div>)}
    </div>
  </section>;
}

export function DashboardTab({ drafts, reports, analytics, handleRetagDatabase }: {
  drafts: number; reports?: number; analytics: boolean; handleRetagDatabase: () => void;
}) {
  const [days, setDays] = useState(analytics ? 30 : 7);
  const { data, error, retry } = useInsights<Overview>("?days=" + days);
  const metrics = [
    ["Students", data?.students, Users, "students"], ["Questions", data?.questions, Database, "global-questions"],
    ["Papers", data?.papers, Files, "mcq-editor"], ["Pending reviews", drafts, ClipboardCheck, "review"]
  ] as const;
  return <div className="space-y-5 text-[13px]">
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight">{analytics ? "Analytics" : "Overview"}</h1>
        <select className="border border-portal-border bg-portal-surface text-xs p-2" value={days}
          aria-label="Student activity period" onChange={e => setDays(Number(e.target.value))}>
          <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option>
        </select>
      </div>
      {!analytics && <div className="flex gap-2">
        <Link className="admin-action bg-portal-surface border border-portal-border" to="/admin/global-questions?create=1"><Plus size={15}/>Add question</Link>
        <Link className="admin-action portal-primary-button" to="/admin/mcq-editor/create"><Plus size={15}/>New paper</Link>
      </div>}
    </div>
    {!analytics && <div className="grid grid-cols-2 xl:grid-cols-4 border border-portal-border bg-portal-border gap-px">
      {metrics.map(([label, value, Icon, path]) => <Link key={path} to={"/admin/"+path} className="p-4 sm:p-5 bg-portal-surface hover:bg-portal-hover">
        <div className="flex gap-2 items-center text-portal-muted text-xs font-medium"><Icon size={16} className="text-portal-brand"/>{label}</div>
        <div className="mt-2 flex justify-between items-end"><strong className="text-2xl tabular-nums">{value?.toLocaleString() ?? "—"}</strong><ArrowUpRight size={15} className="text-portal-muted"/></div>
      </Link>)}
    </div>}
    {error && <p role="alert">{error} <button onClick={retry} className="underline">Retry</button></p>}
    <div className={analytics ? "space-y-5" : "grid lg:grid-cols-[minmax(0,2fr)_minmax(255px,1fr)] gap-5"}>
      {data ? <Activity data={data} key={days} /> : <div role="status" className="admin-card p-5">{error ? "Activity unavailable" : "Loading activity…"}</div>}
      {analytics ? data && (
        <section className="admin-card">
          <h2 className="p-5">Daily breakdown</h2>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-right tabular-nums text-xs sm:text-[13px]">
              <thead className="sticky top-0 bg-portal-inset text-portal-muted">
                <tr><th className="px-1 py-3 sm:px-3 text-left">Date</th><th className="px-1 py-3 sm:px-3">Active<span className="hidden sm:inline"> students</span></th>
                  <th className="px-1 py-3 sm:px-3"><span className="sm:hidden">Joined</span><span className="hidden sm:inline">Registrations</span></th><th className="px-1 py-3 sm:px-3"><span className="sm:hidden">Exams</span><span className="hidden sm:inline">Timed exams completed</span></th></tr>
              </thead>
              <tbody>{[...data.series].reverse().map(day =>
                <tr key={day.date} className="border-t border-portal-border hover:bg-portal-hover">
                  <td className="px-1 py-3 sm:px-3 text-left whitespace-nowrap"><time dateTime={day.date}>{dateLabel(day.date).slice(0,-5)}<span className="hidden sm:inline">{dateLabel(day.date).slice(-5)}</span></time></td>
                  <td className="px-1 py-3 sm:px-3">{day.count}</td><td className="px-1 py-3 sm:px-3">{day.joined}</td><td className="px-1 py-3 sm:px-3">{day.completed}</td>
                </tr>)}</tbody>
            </table>
          </div>
        </section>
      ) : <section className="admin-card p-5">
        <h2>Quick actions</h2>
        <div className="divide-y divide-portal-border mt-2">
          {([
            ["Review drafts", "review", ClipboardCheck, drafts], ["Flagged issues", "reports", Flag, reports],
            ["Import by subject", "questions", FolderInput], ["Manage exams", "exams", GraduationCap], ["Manage packages", "packages", Files]
          ] as const).map(([label, path, Icon, count]) =>
            <Link key={path} to={"/admin/"+path} className="flex items-center gap-3 py-3 hover:text-portal-brand">
              <Icon size={16} className="text-portal-muted"/><span className="flex-1">{label}</span>{count != null && <strong className="text-portal-brand">{count}</strong>}<ChevronRight size={14}/>
            </Link>)}
        </div>
        <button onClick={handleRetagDatabase} className="text-xs text-portal-muted hover:underline mt-3">Retag all questions…</button>
      </section>}
    </div>
    {data && <>
      <div className="grid sm:grid-cols-2 gap-5">
        <Distribution title="Papers by exam" rows={data.boards}/>
        <Distribution title="Top subjects by question count" rows={data.subjects}/>
      </div>
      {!analytics && <div className="grid xl:grid-cols-2 gap-5">
        <section className="admin-card">
          <div className="flex items-center justify-between p-5"><h2>Recent questions</h2><Link className="text-portal-brand" to="/admin/global-questions">View all</Link></div>
          {!data.recent.length && <p className="px-5 pb-5">No questions yet.</p>}
          {data.recent.map(q => <Link key={q.id} to={"/admin/global-questions?id="+q.id} className="block px-5 py-3 border-t border-portal-border hover:bg-portal-hover">
            <p className="truncate font-medium">{plainText(q.title)}</p>
            <p className="text-xs text-portal-muted mt-1">{q.subject || "Unassigned"} · {dateLabel(q.created_at)}</p>
          </Link>)}
        </section>
        <section className="admin-card">
          <div className="flex items-center justify-between p-5"><h2>Recent transactions</h2><Link className="text-portal-brand" to="/admin/transactions">View all</Link></div>
          <div className="bg-portal-inset px-5 py-3 flex flex-wrap gap-x-6 gap-y-2 text-xs">
            <div>All-time revenue<strong className="block text-base">{money(data.revenue)}</strong></div>
            <div>Active subscriptions<strong className="block text-base">{data.subscriptions}</strong></div>
          </div>
          {!data.payments.length && <p className="p-5">No transactions yet.</p>}
          {data.payments.map(p => <div key={p.id} className="flex gap-3 justify-between items-center border-t border-portal-border px-5 py-3">
            <div className="min-w-0"><p className="truncate">{p.name}</p><p className="text-xs text-portal-muted truncate">{p.package} · {dateLabel(p.created_at)}</p></div>
            <div className="text-right shrink-0">{money(p.price)}<br/><PaymentStatus status={p.status}/></div>
          </div>)}
        </section>
      </div>}
    </>}
  </div>;
}
