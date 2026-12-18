import React, { useEffect, useRef, useState } from "react";
import { Pencil, Plus, RefreshCw, Save, Search, Trash2 } from "lucide-react";
import { forumApi, type ForumCategory } from "../../forumApi";

const inputClass = "block mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-white focus:border-violet-400 outline-none";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold disabled:opacity-50 cursor-pointer";

export function ForumCategoriesTab() {
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = (row: ForumCategory) =>
    row.name.toLowerCase().includes(query) || row.slug.toLowerCase().includes(query);
  const filtered = query ? categories.filter(matches) : categories;
  const lastPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const start = (page - 1) * pageSize;
  const [editing, setEditing] = useState<ForumCategory | null>(null);
  const [active, setActive] = useState(true);
  const nameInput = useRef<HTMLInputElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const [busy, setBusy] = useState("load");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (error) feedback.current?.scrollIntoView({ block: "nearest" }); }, [error]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const [order, setOrder] = useState("0");
  const generated = name.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

  function fillForm(category: ForumCategory | null) {
    setEditing(category);
    setName(category?.name ?? "");
    setSlug(category?.slug ?? null);
    setOrder(String(category?.sort_order ?? 0));
    setActive(category?.is_active ?? true);
    setError("");
    setMessage("");
    if (category) {
      nameInput.current?.scrollIntoView({ block: "center" });
      nameInput.current?.focus();
    }
  }

  async function run(action: "load" | "sync" | "save" | "delete", target?: ForumCategory, signal?: AbortSignal) {
    if (action === "delete" && (!target || !window.confirm(
      `Delete “${target.name}”? This cannot be undone. Categories with discussions cannot be deleted.`
    ))) return;
    setBusy(action);
    setError("");
    setMessage("");
    let savedId: number | undefined;
    try {
      if (action === "sync") {
        const { created } = await forumApi<{created: number}>("sync-subjects", {});
        setMessage(created ? `Added ${created} subject categories.` : "All subjects already have categories.");
      } else if (action === "save") {
        const category = await forumApi<ForumCategory>(editing ? `forum-categories/${editing.id}` : "forum-categories", {
          name: name.trim(), slug: (slug ?? generated).trim(), sort_order: Number(order), is_active: active,
        }, undefined, editing ? "PUT" : "POST");
        savedId = category.id;
        fillForm(null);
        setMessage(`${editing ? "Updated" : "Added"} ${category.name}.`);
      } else if (action === "delete" && target) {
        await forumApi<void>(`forum-categories/${target.id}`, undefined, undefined, "DELETE");
        setCategories(rows => rows.filter(row => row.id !== target.id));
        setPage(Math.min(page, Math.max(1, Math.ceil((filtered.length - 1) / pageSize))));
        setMessage(`Deleted ${target.name}.`);
        return;
      }
      const rows = await forumApi<ForumCategory[]>("forum-categories?include_inactive=1", undefined, signal);
      if (signal?.aborted) return;
      setCategories(rows);
      let results = query ? rows.filter(matches) : rows;
      if (savedId !== undefined && !results.some(row => row.id === savedId)) {
        setSearch("");
        results = rows;
      }
      const index = results.findIndex(row => row.id === savedId);
      setPage(index >= 0 ? Math.floor(index / pageSize) + 1 : Math.min(page, Math.max(1, Math.ceil(results.length / pageSize))));
    } catch (err) {
      if (!signal?.aborted) setError((err as Error).message);
    } finally {
      if (!signal?.aborted) setBusy("");
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void run("load", undefined, controller.signal);
    return () => controller.abort();
  }, []);

  return (
    <section className="space-y-5 text-xs text-slate-300">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Forum categories</h2>
          <p className="mt-1 text-slate-400">Sync adds missing subjects and keeps existing categories unchanged.</p>
        </div>
        <button disabled={!!busy || !!editing} onClick={() => run("sync")} className={buttonClass + " border border-violet-500/40 text-violet-300 hover:bg-violet-500/10"}>
          <RefreshCw size={15} className={busy === "sync" ? "animate-spin" : ""} />
          {busy === "sync" ? "Syncing…" : "Sync subjects"}
        </button>
      </div>
      <form onSubmit={e => { e.preventDefault(); if (!busy) void run("save"); }}>
        <fieldset disabled={!!busy} className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:grid-cols-2 xl:grid-cols-[2fr_2fr_1fr_auto] items-end">
          {editing && <div className="col-span-full flex items-center justify-between gap-3">
            <strong className="break-all text-violet-300">Editing {editing.name}</strong>
            <button type="button" className="underline shrink-0" onClick={() => fillForm(null)}>Cancel edit</button>
          </div>}
          <label>Category name
            <input className={inputClass} required maxLength={255} ref={nameInput} placeholder="General Study" value={name} onChange={e => setName(e.target.value)} />
          </label>
          <label>Slug
            <input className={inputClass} required maxLength={255} placeholder="general-study" value={slug ?? generated} onChange={e => setSlug(e.target.value)} />
          </label>
          <label>Sort order
            <input className={inputClass} required type="number" min={0} max={2147483647} value={order} onChange={e => setOrder(e.target.value)} />
          </label>
          <button disabled={!name.trim() || !(slug ?? generated).trim()} className={buttonClass + " bg-violet-600 text-white hover:bg-violet-500"}>
            {editing ? <Save size={16} /> : <Plus size={16} />}
            {busy === "save" ? "Saving…" : editing ? "Save changes" : "Add category"}
          </button>
          <label className="col-span-full flex items-center gap-2">
            <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="accent-violet-500" />
            Show category and its discussions in the student forum
          </label>
        </fieldset>
      </form>
      {message && <p role="status" className="text-emerald-400">{message}</p>}
      {error && <p ref={feedback} role="alert" className="text-rose-400">{error} <button disabled={!!busy} onClick={() => run("load")} className="underline">Reload list</button></p>}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 divide-y divide-slate-800">
        <div className="flex flex-wrap gap-3 items-center justify-between p-4 font-semibold text-slate-400">
          <span>Categories ({filtered.length})</span>
          <label className="relative w-full sm:max-w-xs">
            <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" aria-label="Search categories by name or slug" placeholder="Search by name or slug"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-white placeholder:text-slate-500 focus:border-violet-400 outline-none"
              value={search} disabled={!!busy} onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }} />
          </label>
          <label>Rows per page
            <select className="ml-2 rounded-lg border border-slate-700 bg-slate-950 p-2 text-white"
              disabled={!!busy} value={pageSize} onChange={event => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}>
              {[10, 25, 50].map(size => <option key={size}>{size}</option>)}
            </select>
          </label>
        </div>
        {filtered.slice(start, start + pageSize).map(category => (
          <div key={category.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1 basis-44 break-words">
              <strong className="text-white">{category.name}</strong>
              {!category.is_active && <span className="ml-2 text-amber-400">Inactive</span>}
              <p className="mt-1 text-slate-400">{category.slug}</p>
            </div>
            <span className="text-slate-400">Order {category.sort_order}</span>
            <div className="flex gap-1">
              <button type="button" disabled={!!busy || !!editing} aria-label={`Edit ${category.name}`}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-violet-300 hover:bg-violet-500/10 disabled:opacity-40"
                onClick={() => fillForm(category)}>
                <Pencil size={14} /> Edit
              </button>
              <button type="button" disabled={!!busy || !!editing} aria-label={`Delete ${category.name}`}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-rose-400 hover:bg-rose-500/10 disabled:opacity-40"
                onClick={() => run("delete", category)}>
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        ))}
        {filtered.length > 0 && (
          <nav aria-label="Category pages" className="flex flex-wrap items-center justify-between gap-3 p-4">
            <span>{start + 1}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}</span>
            <div className="flex items-center gap-3">
              <button className={buttonClass + " bg-slate-800"} disabled={!!busy || page === 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page} of {lastPage}</span>
              <button className={buttonClass + " bg-slate-800"} disabled={!!busy || page === lastPage} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </nav>
        )}
        {!filtered.length && !error && <p className="p-6 text-center">{busy ? "Loading…" : query ? "No matching categories." : "Add a category or sync your subjects to get started."}</p>}
      </div>
    </section>
  );
}
