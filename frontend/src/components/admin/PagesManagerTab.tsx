import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Edit2, Eye, EyeOff, LayoutTemplate, Plus, RotateCcw, Route, Save, Trash2, X } from "lucide-react";
import { landingEditorKeys } from "../../landingContent";
import { pageObject, readPageContent, type PageObject, type PageRecord, type PageValue } from "../../pageContent";
import { LandingPageFields } from "./LandingPageFields";
import { fieldLabel, pageInputClass, PageContentFields, PageTextField } from "./PageContentFields";

export interface PagesManagerProps {
  pages: PageRecord[];
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  onPagesChange: Dispatch<SetStateAction<PageRecord[]>>;
  defaults: PageObject;
}

interface PageDraft {
  id?: number;
  title: string;
  slug: string;
  content: PageObject | PageValue[];
}

const pagePresets = [
  { slug: "landing-page", title: "Landing page", description: "Navigation, home, features, pricing, referrals, and policies" },
  { slug: "user-dashboard", title: "Student dashboard", description: "Dashboard headings, practice prompts, and button labels" }
];

const secondaryButton = "inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50";

export function PagesManagerTab({ pages, loading, error, reload, onPagesChange, defaults }: PagesManagerProps) {
  const [draft, setDraft] = useState<PageDraft | null>(null);
  const [lockedSlug, setLockedSlug] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  const startEdit = (page: PageRecord | PageDraft, lock = false) => {
    setActionError("");
    setMessage("");
    setLockedSlug(lock);
    setDraft({ ...page, content: readPageContent(page.content) });
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || busy) return;
    const { id, content } = draft;
    const title = draft.title.trim();
    const slug = draft.slug.trim();
    if (!title || !slug) {
      setActionError("Enter a page title and slug.");
      return;
    }

    setBusy(true);
    setActionError("");
    try {
      const response = await fetch(id === undefined ? "/api/pages" : `/api/pages/${id}`, {
        method: id === undefined ? "POST" : "PUT",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ title, slug, content })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.id) {
        throw new Error(result?.message || "Could not save the page.");
      }
      const saved: PageRecord = result;
      onPagesChange(current => current.some(page => page.id === saved.id)
        ? current.map(page => page.id === saved.id ? saved : page)
        : [...current, saved]);
      setDraft(null);
      setMessage(`Saved ${saved.title}.`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not save the page.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (page: PageRecord) => {
    if (busy || !window.confirm(`Delete page settings for "${page.title}"?`)) return;
    setBusy(true);
    setActionError("");
    setMessage("");
    try {
      const response = await fetch(`/api/pages/${page.id}`, { method: "DELETE", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Could not delete the page.");
      onPagesChange(current => current.filter(item => item.id !== page.id));
      setMessage(`Deleted ${page.title}.`);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not delete the page.");
    } finally {
      setBusy(false);
    }
  };

  const updateContent = (content: PageDraft["content"]) => setDraft(current => current && { ...current, content });

  const draftSlug = draft?.slug.trim();
  const draftObject = pageObject(draft?.content);
  const isSettingsPage = draftSlug === "landing-page" || draftSlug === "user-dashboard";
  const reservedKeys = draftSlug === "landing-page" ? landingEditorKeys : ["dashboardLabels", "sidebarItems"];
  const extraSettings = Object.fromEntries(Object.entries(draftObject).filter(([key]) => !reservedKeys.includes(key)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-slate-100">
          <LayoutTemplate className="size-6 text-emerald-400" /> Page settings
        </h2>
        {!draft && (
          <button
            type="button"
            onClick={() => startEdit({ title: "", slug: "", content: {} })}
            disabled={busy || loading}
            className="admin-button-success inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Plus className="size-4" /> New page
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-400">
          <span>{error}</span>
          <button type="button" onClick={() => void reload()} className={secondaryButton}>Retry</button>
        </div>
      )}
      {message && <p role="status" className="text-sm font-semibold text-emerald-400">{message}</p>}

      {draft ? (
        <form onSubmit={handleSave} className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h3 className="font-semibold text-slate-100">{draft.title || "New page"}</h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => { setDraft(null); setActionError(""); }}
              aria-label="Close page editor"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>
          <fieldset disabled={busy} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <PageTextField label="Page title" value={draft.title} required onChange={title => setDraft({ ...draft, title })} />
              {lockedSlug ? (
                <div className="space-y-1.5 text-sm text-slate-300">
                  <p className="font-semibold">Slug</p>
                  <p className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">{draft.slug}</p>
                </div>
              ) : (
                <PageTextField label="Slug" value={draft.slug} required onChange={slug => setDraft({ ...draft, slug })} />
              )}
            </div>
            {draftSlug === "landing-page" && <LandingPageFields value={draftObject} onChange={updateContent} />}
            {draftSlug === "user-dashboard" && (
              <DashboardFields value={draftObject} defaults={defaults} pages={pages} onChange={updateContent} />
            )}
            {isSettingsPage ? (
              <details className="rounded-xl border border-slate-800 p-4">
                <summary className="cursor-pointer font-semibold text-slate-100">Additional settings</summary>
                <div className="mt-4">
                  <PageContentFields
                    value={extraSettings}
                    reservedKeys={reservedKeys}
                    onChange={extras => updateContent({
                      ...Object.fromEntries(Object.entries(draftObject).filter(([key]) => reservedKeys.includes(key))),
                      ...extras
                    })}
                  />
                </div>
              </details>
            ) : <PageContentFields value={draft.content} onChange={updateContent} />}

            {actionError && <p role="alert" className="text-sm text-rose-400">{actionError}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
              <button type="button" onClick={() => { setDraft(null); setActionError(""); }} className={secondaryButton}>Cancel</button>
              <button type="submit" className="admin-button-success inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">
                <Save className="size-4" /> {busy ? "Saving…" : "Save page"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          {actionError && <p role="alert" className="text-sm text-rose-400">{actionError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {pagePresets.map(preset => (
              <div key={preset.slug} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
                <div>
                  <h3 className="font-semibold text-slate-100">{preset.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{preset.description}</p>
                </div>
                <button
                  type="button"
                  disabled={busy || loading}
                  onClick={() => startEdit(pages.find(page => page.slug === preset.slug) ?? { ...preset, content: {} }, true)}
                  className={secondaryButton}
                >
                  Edit {preset.title.toLowerCase()}
                </button>
              </div>
            ))}
          </div>
          {loading ? <p role="status" className="text-sm text-slate-400">Loading pages…</p> : pages.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950 text-slate-300">
                  <tr><th className="p-4">Page</th><th className="p-4">Slug</th><th className="p-4 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {pages.map(page => (
                    <tr key={page.id}>
                      <td className="p-4 font-semibold text-slate-100">{page.title}</td>
                      <td className="p-4 text-slate-400">{page.slug}</td>
                      <td className="p-4">
                        <div className="flex items-center justify-end gap-2">
                          <button type="button" disabled={busy} onClick={() => startEdit(page, pagePresets.some(preset => preset.slug === page.slug))} aria-label={`Edit ${page.title}`} className="rounded-lg p-2 text-slate-300 hover:bg-slate-800">
                            <Edit2 className="size-4" />
                          </button>
                          <button type="button" disabled={busy} onClick={() => void handleDelete(page)} aria-label={`Delete ${page.title}`} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface SidebarNavItemConfig {
  id: string;
  label: string;
  route: string;
  enabled: boolean;
  order: number;
}

const FALLBACK_SIDEBAR_ITEMS: SidebarNavItemConfig[] = [
  { id: "dashboard", label: "Dashboard", route: "/dashboard", enabled: true, order: 1 },
  { id: "set_practice", label: "Set wise Practice", route: "/set_practice", enabled: true, order: 2 },
  { id: "practice", label: "Subject Wise Practice", route: "/practice", enabled: true, order: 3 },
  { id: "bookmarks", label: "Saved Questions", route: "/bookmarks", enabled: true, order: 4 },
  { id: "history", label: "My Report", route: "/history", enabled: true, order: 5 },
  { id: "leaderboard", label: "Leaderboard", route: "/leaderboard", enabled: true, order: 6 },
  { id: "forum", label: "Discussion Forum", route: "/forum", enabled: true, order: 7 },
  { id: "subscription", label: "Premium Subscription", route: "/subscription", enabled: true, order: 8 },
  { id: "refer_earn", label: "Refer & Earn", route: "/refer_earn", enabled: true, order: 9 },
  { id: "about", label: "About Us & Support", route: "/about", enabled: true, order: 10 }
];

function normalizeSidebarItems(raw: unknown): SidebarNavItemConfig[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .filter(item => String(item.id || "") !== "admin")
    .map((item, idx) => {
      const id = String(item.id || `nav-${idx + 1}`);
      const rawRoute = typeof item.route === "string" && item.route.trim()
        ? item.route.trim()
        : `/${id}`;
      return {
        id,
        label: typeof item.label === "string" ? item.label : id,
        route: rawRoute,
        enabled: item.enabled !== false,
        order: typeof item.order === "number" && !Number.isNaN(item.order) ? item.order : idx + 1
      };
    });
}

function normalizeRouteInput(routeValue: string): string {
  const trimmed = routeValue.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

const DEFAULT_DASHBOARD_LABELS: PageObject = {
  preparingFor: "Currently Preparing For",
  papersAvailable: "sets of previous board papers and new mock modules available.",
  browseButton: "Browse Available Papers",
  arenaTitle: "Practice MCQ Arena",
  arenaSubtitle: "Select any of the curated question papers below to begin simulating with active timer constraints.",
  allPapersButton: "View All Arena Papers",
  arenaSelectSubtitle: "Choose a specific Nepalese province or central public service commission to access localized question sets."
};

function DashboardFields({ value, defaults, pages, onChange }: {
  value: PageObject;
  defaults: PageObject;
  pages: PageRecord[];
  onChange: (value: PageObject) => void;
}) {
  const dashboardLabels = pageObject(value.dashboardLabels);
  const rawDefaultLabels = pageObject(defaults.dashboardLabels);
  const defaultLabels = Object.keys(rawDefaultLabels).length > 0 ? rawDefaultLabels : DEFAULT_DASHBOARD_LABELS;

  const defaultSidebarItems = (() => {
    const parsedDefaults = normalizeSidebarItems(defaults.sidebarItems);
    return parsedDefaults.length > 0 ? parsedDefaults : FALLBACK_SIDEBAR_ITEMS;
  })();

  const sidebarItems = Array.isArray(value.sidebarItems)
    ? normalizeSidebarItems(value.sidebarItems)
    : defaultSidebarItems;

  const sortedSidebarItems = [...sidebarItems].sort((a, b) => a.order - b.order);

  const [newLabel, setNewLabel] = useState("");
  const [newRoute, setNewRoute] = useState("");
  const [newEnabled, setNewEnabled] = useState(true);

  const commitSidebarItems = (nextItems: SidebarNavItemConfig[]) => {
    onChange({
      ...value,
      sidebarItems: nextItems as unknown as PageValue[]
    });
  };

  const handleUpdateItem = (id: string, patch: Partial<SidebarNavItemConfig>) => {
    commitSidebarItems(
      sidebarItems.map(item => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    commitSidebarItems(sidebarItems.filter(item => item.id !== id));
  };

  const handleAddNavItem = () => {
    const label = newLabel.trim();
    const route = normalizeRouteInput(newRoute);
    if (!label || !route) return;

    const baseId = route
      .replace(/^https?:\/\//i, "")
      .replace(/^\/+/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "custom_route";

    let uniqueId = baseId;
    let counter = 2;
    while (sidebarItems.some(item => item.id === uniqueId)) {
      uniqueId = `${baseId}_${counter}`;
      counter += 1;
    }

    const maxOrder = sidebarItems.reduce((max, item) => Math.max(max, item.order), 0);
    commitSidebarItems([
      ...sidebarItems,
      {
        id: uniqueId,
        label,
        route,
        enabled: newEnabled,
        order: maxOrder + 1
      }
    ]);
    setNewLabel("");
    setNewRoute("");
    setNewEnabled(true);
  };

  const availablePageRoutes = pages
    .filter(p => p.slug !== "landing-page" && p.slug !== "user-dashboard")
    .map(p => ({ slug: p.slug.startsWith("/") ? p.slug : `/${p.slug}`, title: p.title }));

  return (
    <div className="space-y-5">
      {/* Sidebar Navigation & Routes Configuration */}
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Route className="size-4 text-emerald-400" />
              <span>User Dashboard Sidebar Navigation</span>
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Toggle Active/Inactive to control visibility in the student sidebar, edit routes, or add new navigation routes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => commitSidebarItems(defaultSidebarItems)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="size-3.5" /> Restore defaults
          </button>
        </div>

        <datalist id="dashboard-page-routes">
          {availablePageRoutes.map(p => (
            <option key={p.slug} value={p.slug}>{p.title}</option>
          ))}
        </datalist>

        <div className="space-y-2.5">
          {sortedSidebarItems.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
              No sidebar navigation items configured. Add a route below or restore defaults.
            </p>
          ) : (
            sortedSidebarItems.map(item => (
              <div
                key={item.id}
                className={`grid grid-cols-1 items-center gap-2.5 rounded-xl border p-3 sm:grid-cols-12 ${
                  item.enabled
                    ? "border-slate-800 bg-slate-900/90"
                    : "border-slate-800/60 bg-slate-950/70 opacity-75"
                }`}
              >
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Label
                  </label>
                  <input
                    type="text"
                    value={item.label}
                    placeholder="Sidebar item label"
                    onChange={e => handleUpdateItem(item.id, { label: e.target.value })}
                    className={pageInputClass}
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Route
                  </label>
                  <input
                    type="text"
                    list="dashboard-page-routes"
                    value={item.route}
                    placeholder="Add route (e.g. /dashboard or /custom-page)"
                    onChange={e => handleUpdateItem(item.id, { route: e.target.value })}
                    onBlur={e => handleUpdateItem(item.id, { route: normalizeRouteInput(e.target.value) || `/${item.id}` })}
                    className={`${pageInputClass} font-mono text-xs`}
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={item.order}
                    onChange={e => handleUpdateItem(item.id, { order: Number(e.target.value) || 1 })}
                    className={`${pageInputClass} text-center`}
                  />
                </div>

                <div className="flex items-end justify-between gap-2 pt-4 sm:col-span-3 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => handleUpdateItem(item.id, { enabled: !item.enabled })}
                    aria-pressed={item.enabled}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      item.enabled
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {item.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    <span>{item.enabled ? "Active" : "Inactive"}</span>
                  </button>
{/*
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label={`Remove ${item.label}`}
                    className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button> */}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add New Sidebar Route Placeholder Form */}
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-3.5">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
            Add New Sidebar Route
          </p>
          <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-12">
            <label className="block space-y-1 text-xs font-semibold text-slate-300 sm:col-span-4">
              <span>Navigation Label</span>
              <input
                type="text"
                value={newLabel}
                onChange={e => setNewLabel(e.target.value)}
                placeholder="e.g. Study Guide"
                className={pageInputClass}
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-slate-300 sm:col-span-4">
              <span>Route Path / URL</span>
              <input
                type="text"
                list="dashboard-page-routes"
                value={newRoute}
                onChange={e => setNewRoute(e.target.value)}
                placeholder="Add route (e.g. /study-guide)"
                className={`${pageInputClass} font-mono text-xs`}
              />
            </label>

            <div className="flex items-center gap-2 sm:col-span-4 sm:justify-end">
              <button
                type="button"
                onClick={() => setNewEnabled(prev => !prev)}
                aria-pressed={newEnabled}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  newEnabled
                    ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-700 bg-slate-800 text-slate-400"
                }`}
              >
                {newEnabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                <span>{newEnabled ? "Active" : "Inactive"}</span>
              </button>

              <button
                type="button"
                disabled={!newLabel.trim() || !newRoute.trim()}
                onClick={handleAddNavItem}
                className="admin-button-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Add Route</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dashboard Copy / Labels */}
      <div className="grid gap-4 rounded-xl border border-slate-800 p-4 sm:grid-cols-2">
        {Object.entries({ ...defaultLabels, ...dashboardLabels }).map(([name, text]) => (
          <PageTextField
            key={name}
            label={fieldLabel(name)}
            value={typeof text === "string" ? text : ""}
            multiline={typeof defaultLabels[name] === "string" && defaultLabels[name].length > 70}
            onChange={text => onChange({ ...value, dashboardLabels: { ...dashboardLabels, [name]: text } })}
          />
        ))}
      </div>
    </div>
  );
}
