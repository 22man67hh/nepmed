import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  ShieldAlert,
  Upload,
  X
} from "lucide-react";

import { resolveSettingAssetUrl, type SiteSettings } from "../../siteSettings";

interface SettingsTabProps {
  onSettingsSaved?: (settings: SiteSettings) => void;
}

interface SettingsFormState {
  name: string;
  email: string;
  phone: string;
  address: string;
  description: string;
  whatsapp: string;
  under_maintenance: boolean;
}

const emptyForm: SettingsFormState = {
  name: "",
  email: "",
  phone: "",
  address: "",
  description: "",
  whatsapp: "",
  under_maintenance: false
};

const MAX_LOGO_SIZE = 2 * 1024 * 1024;
const MAX_FAVICON_SIZE = 1 * 1024 * 1024;

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("nepmed_auth_token");
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none transition-colors";

export function SettingsTab({ onSettingsSaved }: SettingsTabProps = {}) {
  const [form, setForm] = useState<SettingsFormState>(emptyForm);
  const [savedLogo, setSavedLogo] = useState<string | null>(null);
  const [savedFavicon, setSavedFavicon] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const [logoLoadError, setLogoLoadError] = useState(false);
  const [faviconLoadError, setFaviconLoadError] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const applySettings = (data: SiteSettings | null) => {
    if (!data || typeof data !== "object" || !("name" in data)) {
      setForm(emptyForm);
      setSavedLogo(null);
      setSavedFavicon(null);
      setUpdatedAt(null);
      return;
    }

    setForm({
      name: data.name || "",
      email: data.email || "",
      phone: data.phone || "",
      address: data.address || "",
      description: data.description || "",
      whatsapp: data.whatsapp || "",
      under_maintenance: Boolean(Number(data.under_maintenance))
    });
    setSavedLogo(data.logo || null);
    setSavedFavicon(data.favicon || null);
    setUpdatedAt(data.updated_at || null);
    setLogoLoadError(false);
    setFaviconLoadError(false);
  };

  const fetchSettings = async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/settings", {
        signal,
        headers: getAuthHeaders()
      });
      if (res.status === 401) {
        setError("Your session expired. Please sign in to the admin panel again.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.message || `Failed to load settings (${res.status}).`);
        return;
      }
      const data = await res.json().catch(() => null);
      if (signal?.aborted) return;
      applySettings(data);
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : "Could not load site settings.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetchSettings(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    setLogoLoadError(false);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  useEffect(() => {
    if (!faviconFile) {
      setFaviconPreview(null);
      return;
    }
    const url = URL.createObjectURL(faviconFile);
    setFaviconPreview(url);
    setFaviconLoadError(false);
    return () => URL.revokeObjectURL(url);
  }, [faviconFile]);

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "favicon"
  ) => {
    const file = event.currentTarget.files?.[0] ?? null;
    if (!file) return;

    const maxSize = kind === "logo" ? MAX_LOGO_SIZE : MAX_FAVICON_SIZE;
    if (file.size > maxSize) {
      event.currentTarget.value = "";
      setError(
        kind === "logo"
          ? "Logo image must be 2 MB or smaller."
          : "Favicon image must be 1 MB or smaller."
      );
      return;
    }

    setError("");
    if (kind === "logo") setLogoFile(file);
    else setFaviconFile(file);
  };

  const clearSelectedFile = (kind: "logo" | "favicon") => {
    if (kind === "logo") {
      setLogoFile(null);
      if (logoInputRef.current) logoInputRef.current.value = "";
    } else {
      setFaviconFile(null);
      if (faviconInputRef.current) faviconInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!form.name.trim()) {
      setError("Site name is required.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.set("name", form.name.trim());
      formData.set("email", form.email.trim());
      formData.set("phone", form.phone.trim());
      formData.set("address", form.address.trim());
      formData.set("description", form.description.trim());
      formData.set("whatsapp", form.whatsapp.trim());
      formData.set("under_maintenance", form.under_maintenance ? "1" : "0");
      if (logoFile) formData.set("logo", logoFile);
      if (faviconFile) formData.set("favicon", faviconFile);

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json().catch(() => null)
        : null;
      if (res.status === 401) {
        setError("Your session expired. Please sign in to the admin panel again.");
        return;
      }
      if (res.status === 403) {
        setError("Admin privileges are required to update site settings.");
        return;
      }
      if (res.status === 404 && !contentType.includes("application/json")) {
        setError("Settings API route was not proxied. Please restart the frontend server (npm run dev).");
        return;
      }
      if (!res.ok) {
        const validationMessage = data?.errors
          ? Object.values(data.errors).flat().join(" ")
          : "";
        setError(validationMessage || data?.message || `Failed to save settings (${res.status}).`);
        return;
      }

      applySettings(data);
      if (data && typeof data === "object" && "name" in data) {
        onSettingsSaved?.(data as SiteSettings);
      }
      clearSelectedFile("logo");
      clearSelectedFile("favicon");
      setMessage("Site settings saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save site settings.");
    } finally {
      setSaving(false);
    }
  };

  const displayedLogo = logoPreview || resolveSettingAssetUrl(savedLogo);
  const displayedFavicon = faviconPreview || resolveSettingAssetUrl(savedFavicon);

  return (
    <section className="space-y-5 text-xs text-slate-300 max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Site Settings</h2>
          <p className="mt-1 text-slate-400">
            Manage platform identity, contact details, branding assets, and maintenance mode.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {updatedAt && !loading && (
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Updated{" "}
              {new Date(updatedAt).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
              })}
            </span>
          )}
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => {
              setMessage("");
              clearSelectedFile("logo");
              clearSelectedFile("favicon");
              void fetchSettings();
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Reload
          </button>
        </div>
      </div>

      {/* Feedback banners */}
      {message && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-emerald-300"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-rose-300"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="text-rose-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-violet-400" />
          <p>Loading site settings…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* General Information */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Globe className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-bold text-white">General Information</h3>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <label className="space-y-1.5 block">
                <span className="font-semibold text-slate-300">
                  Site Name <span className="text-rose-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={form.name}
                  onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. PrepzaNepal"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 block">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-300">Description</span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {form.description.length}/255
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={255}
                  value={form.description}
                  onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Short tagline or description shown for your platform"
                  className={inputClass}
                />
              </label>
            </div>
          </div>

          {/* Contact Information */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Mail className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-bold text-white">Contact Details</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  Support Email
                </span>
                <input
                  type="email"
                  maxLength={255}
                  value={form.email}
                  onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="support@example.com"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  Phone Number
                </span>
                <input
                  type="tel"
                  maxLength={255}
                  value={form.phone}
                  onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="+977-98XXXXXXXX"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-slate-400" />
                  WhatsApp
                </span>
                <input
                  type="text"
                  maxLength={255}
                  value={form.whatsapp}
                  onChange={e => setForm(prev => ({ ...prev, whatsapp: e.target.value }))}
                  placeholder="+977-98XXXXXXXX or WhatsApp link"
                  className={inputClass}
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  Address
                </span>
                <input
                  type="text"
                  maxLength={255}
                  value={form.address}
                  onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="Kathmandu, Nepal"
                  className={inputClass}
                />
              </label>
            </div>
          </div>

          {/* Branding Assets */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <ImageIcon className="w-4 h-4 text-violet-400" />
              <h3 className="text-sm font-bold text-white">Branding Assets</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Logo */}
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">Site Logo</p>
                    <p className="text-[11px] text-slate-400">PNG, JPG, SVG, or WebP · max 2 MB</p>
                  </div>
                  {logoFile && (
                    <button
                      type="button"
                      onClick={() => clearSelectedFile("logo")}
                      className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Remove selection
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-14 w-28 rounded-lg border border-slate-700 bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                    {displayedLogo && !logoLoadError ? (
                      <img
                        src={displayedLogo}
                        alt="Site logo preview"
                        className="max-h-full max-w-full object-contain p-1.5"
                        onError={() => setLogoLoadError(true)}
                      />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5 text-violet-400" />
                      <span>{savedLogo || logoFile ? "Replace Logo" : "Upload Logo"}</span>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={e => handleFileChange(e, "logo")}
                      />
                    </label>
                    <p className="text-[10px] text-slate-400 truncate font-mono">
                      {logoFile
                        ? `Selected: ${logoFile.name}`
                        : savedLogo
                        ? savedLogo
                        : "No logo uploaded"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Favicon */}
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-white">Favicon</p>
                    <p className="text-[11px] text-slate-400">ICO, PNG, SVG, or WebP · max 1 MB</p>
                  </div>
                  {faviconFile && (
                    <button
                      type="button"
                      onClick={() => clearSelectedFile("favicon")}
                      className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                    >
                      Remove selection
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="size-14 rounded-lg border border-slate-700 bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                    {displayedFavicon && !faviconLoadError ? (
                      <img
                        src={displayedFavicon}
                        alt="Favicon preview"
                        className="max-h-9 max-w-9 object-contain"
                        onError={() => setFaviconLoadError(true)}
                      />
                    ) : (
                      <Globe className="w-5 h-5 text-slate-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5 text-violet-400" />
                      <span>{savedFavicon || faviconFile ? "Replace Favicon" : "Upload Favicon"}</span>
                      <input
                        ref={faviconInputRef}
                        type="file"
                        accept="image/*,.ico"
                        className="sr-only"
                        onChange={e => handleFileChange(e, "favicon")}
                      />
                    </label>
                    <p className="text-[10px] text-slate-400 truncate font-mono">
                      {faviconFile
                        ? `Selected: ${faviconFile.name}`
                        : savedFavicon
                        ? savedFavicon
                        : "No favicon uploaded"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Maintenance Mode */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`size-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                    form.under_maintenance
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                      : "bg-slate-950 border-slate-800 text-slate-400"
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">Maintenance Mode</h3>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm border ${
                        form.under_maintenance
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                      }`}
                    >
                      {form.under_maintenance ? "Active" : "Site Live"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-lg">
                    Toggle this on when performing updates or migrations to flag the platform as under maintenance.
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={form.under_maintenance}
                aria-label="Toggle maintenance mode"
                onClick={() =>
                  setForm(prev => ({ ...prev, under_maintenance: !prev.under_maintenance }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  form.under_maintenance
                    ? "bg-amber-600 border-amber-500"
                    : "bg-slate-800 border-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                    form.under_maintenance ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Save Action Bar */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || !form.name.trim()}
              className="admin-button-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Settings</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
