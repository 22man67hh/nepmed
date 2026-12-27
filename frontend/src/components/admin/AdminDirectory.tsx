import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { dateLabel, money, useInsights } from "./insights";

export interface Payment {
  id: number; name: string; package: string; price: string; status: string | null; created_at: string | null;
}
interface Student { id: number; name: string; email: string; created_at: string | null }
interface Directory { data: (Payment | Student)[]; total: number; last_page: number }

export function PaymentStatus({ status }: { status: string | null }) {
  return <span className={`capitalize text-xs font-medium ${status === "completed" ? "text-portal-brand" : status === "failed" ? "text-portal-danger" : "text-portal-accent"}`}>{status || "Unknown"}</span>;
}

export function AdminDirectory({ section }: {section: "students" | "transactions"}) {
  const location = useLocation();
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get("search") || "");
  const [page, setPage] = useState(1);
  const { data, error, retry } = useInsights<Directory>(`/${section}?page=${page}&search=${encodeURIComponent(search.trim())}`, 200);
  const students = section === "students";
  const headers = students ? ["Student", "Email", "Joined"] : ["Student", "Package", "Amount", "Status", "Created"];
  return <section className="admin-card text-[13px]">
    <div className="flex items-center justify-between flex-wrap gap-3 p-4">
      <h2 className="font-semibold capitalize">{section} {data && `(${data.total.toLocaleString()})`}</h2>
      <input type="search" className="border border-portal-border px-3 py-2 bg-portal-canvas w-full sm:w-80" maxLength={100}
        aria-label={"Search " + section} placeholder={students ? "Search name or email" : "Search student, package or status"}
        value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
    </div>
    {error ? <button className="p-5 underline" onClick={retry}>{error} Retry</button> : !data ? <p className="p-5">Loading…</p> :
      !data.data.length ? <p className="p-5">No matching records.</p> : <>
        <div className="overflow-auto"><table className="w-full text-left whitespace-nowrap">
          <thead className="bg-portal-inset text-portal-muted"><tr>{headers.map(h => <th className="font-medium px-4 py-3" key={h}>{h}</th>)}</tr></thead>
          <tbody>{data.data.map(row => <tr key={row.id} className="border-t border-portal-border hover:bg-portal-hover">
            <td className="px-4 py-3">{row.name}</td>
            {"email" in row ? <td className="px-4">{row.email}</td> : <>
              <td className="px-4">{row.package}</td><td className="px-4">{money(row.price)}</td>
              <td className="px-4"><PaymentStatus status={row.status} /></td>
            </>}
            <td className="px-4 text-portal-muted">{dateLabel(row.created_at)}</td>
          </tr>)}</tbody>
        </table></div>
        <div className="p-4 flex justify-between border-t border-portal-border">
          <button disabled={page === 1} className="disabled:opacity-40" onClick={() => setPage(page - 1)}>Previous</button>
          <span>{page} / {data.last_page}</span>
          <button disabled={page >= data.last_page} className="disabled:opacity-40" onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </>}
  </section>;
}
