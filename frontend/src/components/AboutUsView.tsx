/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Send,
  Ticket,
  Users
} from "lucide-react";
import { UserProfile, CMSContent } from "../types";
import {
  buildWhatsAppHref,
  resolveSettingAssetUrl,
  type SiteSettings
} from "../siteSettings";

interface TicketItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  category: string;
  message: string;
  status: "open" | "resolved";
  createdAt: string;
}

interface TeamMemberView {
  name: string;
  role: string;
  avatar: string;
  institution: string;
  specialty: string;
  badge?: string;
}

interface AboutUsViewProps {
  userProfile: UserProfile;
  cmsContent: CMSContent;
  dbTeams?: any[];
  siteSettings?: SiteSettings | null;
}

function getInitials(name: string): string {
  const parts = (name || "")
    .replace(/^(dr\.?|prof\.?)\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatTicketDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recent";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function TeamAvatar({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="size-12 rounded-lg bg-portal-brand/10 border border-portal-brand/25 text-portal-brand font-bold text-sm flex items-center justify-center shrink-0">
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-12 rounded-lg bg-portal-inset border border-portal-border object-cover shrink-0"
    />
  );
}

export default function AboutUsView({
  userProfile,
  cmsContent,
  dbTeams = [],
  siteSettings
}: AboutUsViewProps) {
  const [logoError, setLogoError] = useState(false);
  const siteLogoUrl = resolveSettingAssetUrl(siteSettings?.logo);
  const siteName = siteSettings?.name?.trim() || cmsContent.brandName || "About Us";
  const whatsappHref = buildWhatsAppHref(siteSettings?.whatsapp);

  useEffect(() => {
    setLogoError(false);
  }, [siteLogoUrl]);

  // Contact / Ticket form states
  const [ticketName, setTicketName] = useState(userProfile.name || "");
  const [ticketEmail, setTicketEmail] = useState(userProfile.email || "");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketCategory, setTicketCategory] = useState("General Inquiry");
  const [ticketMessage, setTicketMessage] = useState("");

  useEffect(() => {
    if (!ticketName && userProfile.name) setTicketName(userProfile.name);
    if (!ticketEmail && userProfile.email) setTicketEmail(userProfile.email);
  }, [userProfile.name, userProfile.email]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Tickets list states
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState("");

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(prev => (prev === key ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const userEmailKey = (userProfile.email || "").trim().toLowerCase();

  const fetchTickets = useCallback(async () => {
    setLoadingTickets(true);
    setTicketsError("");
    try {
      const url = userEmailKey
        ? `/api/support/tickets?email=${encodeURIComponent(userEmailKey)}`
        : "/api/support/tickets";
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) {
        throw new Error(`Could not load tickets (${response.status}).`);
      }
      const data = await response.json().catch(() => null);
      if (!Array.isArray(data)) {
        setTickets([]);
        return;
      }
      const scoped = userEmailKey
        ? data.filter(
            (t: TicketItem) => (t.email || "").trim().toLowerCase() === userEmailKey
          )
        : data;
      setTickets(scoped);
    } catch (e) {
      setTicketsError(
        e instanceof Error ? e.message : "Could not load your support tickets."
      );
    } finally {
      setLoadingTickets(false);
    }
  }, [userEmailKey]);

  useEffect(() => {
    void fetchTickets();
  }, [fetchTickets]);

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");

    const cleanName = ticketName.trim();
    const cleanEmail = ticketEmail.trim();
    const cleanSubject = ticketSubject.trim();
    const cleanMessage = ticketMessage.trim();

    if (!cleanName || !cleanEmail || !cleanSubject || !cleanMessage) {
      setErrorMessage("Please fill in all required fields before submitting.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/support/ticket", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          subject: cleanSubject,
          category: ticketCategory,
          message: cleanMessage
        })
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorMessage(
          data?.error || data?.message || `Failed to submit ticket (${response.status}).`
        );
        return;
      }

      setSuccessMessage(
        "Your support ticket has been submitted. Our team will review and respond as soon as possible."
      );
      setTicketSubject("");
      setTicketMessage("");
      void fetchTickets();
    } catch {
      setErrorMessage("Could not reach the support service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Build team list safely from DB or CMS fallback
  const teamList: TeamMemberView[] =
    dbTeams.length > 0
      ? dbTeams
          .filter((t: any) => t.status !== "inactive")
          .map((t: any) => ({
            name: String(t.name || "Team Member"),
            role: String(t.designation || t.role || ""),
            avatar: String(t.image || t.avatarUrl || t.avatar || ""),
            institution: String(t.hospital || t.institution || ""),
            specialty: String(t.specialty || ""),
            badge: t.badge ? String(t.badge) : undefined
          }))
      : (cmsContent?.editorialTeam || [])
          .filter((member: any) => member.enabled !== false)
          .map((member: any) => ({
            name: String(member.name || "Team Member"),
            role: String(member.role || ""),
            avatar: String(member.avatar || member.avatarUrl || ""),
            institution: String(member.institution || ""),
            specialty: String(member.specialty || ""),
            badge: member.badge ? String(member.badge) : undefined
          }));

  const labels = cmsContent?.aboutUsLabels || {
    heroTitle: "About Us",
    heroDescription: "",
    teamTitle: "Editorial Board & Faculty",
    contactTitle: "Official Contact Details",
    contactDescription: "",
    officeTitle: "Office Address",
    officeText: "",
    emailTitle: "Email Support",
    emailText: "",
    phoneTitle: "Phone & Support Hours",
    phoneText: ""
  };

  const contactEmail = siteSettings?.email?.trim() || "";
  const contactPhone = siteSettings?.phone?.trim() || "";
  const contactWhatsapp = siteSettings?.whatsapp?.trim() || "";
  const contactAddress = siteSettings?.address?.trim() || "";

  const contactCards = [
    {
      key: "email",
      label: labels.emailTitle || "Email Support",
      value: contactEmail || labels.emailText || "",
      href: contactEmail ? `mailto:${contactEmail}` : null,
      copyable: contactEmail || null,
      icon: Mail,
      external: false
    },
    {
      key: "phone",
      label: labels.phoneTitle || "Phone Support",
      value: contactPhone || labels.phoneText || "",
      href: contactPhone ? `tel:${contactPhone.replace(/\s+/g, "")}` : null,
      copyable: contactPhone || null,
      icon: Phone,
      external: false
    },
    {
      key: "whatsapp",
      label: "WhatsApp",
      value: contactWhatsapp,
      href: whatsappHref,
      copyable: contactWhatsapp || null,
      icon: MessageCircle,
      external: true
    },
    {
      key: "address",
      label: labels.officeTitle || "Office Address",
      value: contactAddress || labels.officeText || "",
      href: null,
      copyable: contactAddress || null,
      icon: MapPin,
      external: false
    }
  ].filter(item => item.value.trim().length > 0 || item.key !== "whatsapp");

  const inputClass =
    "w-full bg-portal-inset border border-portal-border rounded-lg px-3 py-2 text-xs text-portal-text placeholder:text-portal-muted focus:outline-none focus:border-portal-brand transition-colors";

  return (
    <div id="about-us-container" className="portal-page space-y-5 text-portal-text">
      {/* Header Card */}
      <section className="bg-portal-surface border border-portal-border rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div
          className={`size-14 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden ${
            siteLogoUrl && !logoError
              ? "bg-portal-inset border-portal-border p-1.5"
              : "bg-portal-brand/10 border-portal-brand/25 text-portal-brand"
          }`}
        >
          {siteLogoUrl && !logoError ? (
            <img
              src={siteLogoUrl}
              alt={`${siteName} logo`}
              className="w-full h-full object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <Info className="w-6 h-6" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold text-portal-text tracking-tight">
            {siteSettings?.name?.trim() ? `About ${siteName}` : labels.heroTitle}
          </h1>
          <p className="text-xs sm:text-sm text-portal-secondary mt-1.5 leading-relaxed whitespace-pre-wrap max-w-3xl">
            {siteSettings?.description?.trim() ||
              labels.heroDescription ||
              "Reach our editorial and technical support team or browse the faculty behind our question bank."}
          </p>
        </div>
      </section>

      {/* Contact Strip (Clean hairline grid) */}
      <section className="bg-portal-surface border border-portal-border rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-portal-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-portal-text">
              {labels.contactTitle || "Official Contact Details"}
            </h2>
            {labels.contactDescription && (
              <p className="text-[11px] text-portal-muted mt-0.5">
                {labels.contactDescription}
              </p>
            )}
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            contactCards.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
          } gap-px bg-portal-border`}
        >
          {contactCards.map(item => {
            const Icon = item.icon;
            const hasValue = item.value.trim().length > 0;
            return (
              <div
                key={item.key}
                className="bg-portal-surface p-4 flex flex-col justify-between gap-2 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-portal-muted">
                    <Icon className="w-3.5 h-3.5 text-portal-brand shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.copyable && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.key, item.copyable!)}
                      aria-label={`Copy ${item.label}`}
                      title={`Copy ${item.label}`}
                      className="text-portal-muted hover:text-portal-text p-1 rounded hover:bg-portal-hover transition-colors cursor-pointer shrink-0"
                    >
                      {copiedKey === item.key ? (
                        <Check className="w-3.5 h-3.5 text-portal-brand" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {hasValue ? (
                  item.href ? (
                    <a
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      className="text-xs font-semibold text-portal-brand hover:underline break-all whitespace-pre-wrap leading-relaxed"
                    >
                      {item.value}
                    </a>
                  ) : (
                    <p className="text-xs font-medium text-portal-text whitespace-pre-wrap break-words leading-relaxed">
                      {item.value}
                    </p>
                  )
                ) : (
                  <p className="text-xs text-portal-muted italic">Not added yet</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Split: Support Form + Tickets on Right, Editorial Team on Left */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Editorial Team */}
        <section className="lg:col-span-7 bg-portal-surface border border-portal-border rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-portal-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-portal-brand" />
              <h2 className="text-sm font-bold text-portal-text">
                {labels.teamTitle || "Editorial Board & Faculty"}
              </h2>
            </div>
            {teamList.length > 0 && (
              <span className="text-[11px] font-mono text-portal-muted bg-portal-inset border border-portal-border px-2 py-0.5 rounded-md tabular-nums">
                {teamList.length} {teamList.length === 1 ? "member" : "members"}
              </span>
            )}
          </div>

          {teamList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-portal-border">
              {teamList.map((member, i) => (
                <article
                  key={`${member.name}-${i}`}
                  className="bg-portal-surface p-4 sm:p-5 flex items-start gap-3.5 min-w-0"
                >
                  <TeamAvatar src={member.avatar} name={member.name} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold text-portal-text leading-snug break-words">
                        {member.name}
                      </h3>
                      {member.badge && (
                        <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-portal-brand/10 text-portal-brand border border-portal-brand/25">
                          {member.badge}
                        </span>
                      )}
                    </div>
                    {member.role && (
                      <p className="text-xs text-portal-brand font-medium leading-snug">
                        {member.role}
                      </p>
                    )}
                    {member.institution && (
                      <p className="text-[11px] text-portal-muted flex items-start gap-1 leading-snug pt-0.5">
                        <Building2 className="w-3 h-3 shrink-0 mt-0.5" />
                        <span className="break-words">{member.institution}</span>
                      </p>
                    )}
                    {member.specialty && (
                      <p className="text-[11px] text-portal-secondary pt-1.5 border-t border-portal-border mt-2 leading-snug">
                        <span className="text-portal-muted font-medium">Focus: </span>
                        {member.specialty}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center text-portal-muted">
              <Users className="w-7 h-7 mx-auto mb-2 opacity-70" />
              <p className="text-xs font-semibold text-portal-secondary">
                No team members listed yet
              </p>
              <p className="text-[11px] text-portal-muted mt-1">
                Editorial board members added in the admin panel will appear here.
              </p>
            </div>
          )}
        </section>

        {/* Right: Support Ticket Form & Ticket History */}
        <div className="lg:col-span-5 space-y-5">
          {/* Open Support Ticket */}
          <section className="bg-portal-surface border border-portal-border rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-portal-border">
              <h2 className="text-sm font-bold text-portal-text flex items-center gap-2">
                <Ticket className="w-4 h-4 text-portal-brand" />
                <span>Contact Support</span>
              </h2>
              <p className="text-[11px] text-portal-muted mt-0.5">
                Send a message directly to our editorial or technical team.
              </p>
            </div>

            <div className="p-5 space-y-4">
              {successMessage && (
                <div
                  role="status"
                  className="bg-portal-brand/10 border border-portal-brand/25 p-3 rounded-lg text-portal-brand text-xs flex items-start gap-2 leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="bg-portal-danger/10 border border-portal-danger/25 p-3 rounded-lg text-portal-danger text-xs flex items-start gap-2 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleTicketSubmit} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-portal-secondary">
                      Your Name <span className="text-portal-danger">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={ticketName}
                      onChange={e => setTicketName(e.target.value)}
                      className={inputClass}
                      placeholder="Full name"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-portal-secondary">
                      Your Email <span className="text-portal-danger">*</span>
                    </span>
                    <input
                      type="email"
                      required
                      value={ticketEmail}
                      onChange={e => setTicketEmail(e.target.value)}
                      className={inputClass}
                      placeholder={contactEmail || "you@example.com"}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-portal-secondary">
                      Category
                    </span>
                    <select
                      value={ticketCategory}
                      onChange={e => setTicketCategory(e.target.value)}
                      className={`${inputClass} cursor-pointer`}
                    >
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Subscription Issue">Subscription & Activation</option>
                      <option value="Technical Bug">Technical Issue</option>
                      <option value="Question Correction">Question Correction</option>
                      <option value="Partnership">Partnership</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-portal-secondary">
                      Subject <span className="text-portal-danger">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={ticketSubject}
                      onChange={e => setTicketSubject(e.target.value)}
                      className={inputClass}
                      placeholder="Brief topic"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-portal-secondary">
                    Message <span className="text-portal-danger">*</span>
                  </span>
                  <textarea
                    rows={4}
                    required
                    value={ticketMessage}
                    onChange={e => setTicketMessage(e.target.value)}
                    className={`${inputClass} leading-relaxed resize-y`}
                    placeholder="Describe your question or issue clearly..."
                  />
                </label>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full portal-primary-button font-semibold py-2.5 px-4 rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Support Ticket</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </section>

          {/* My Logged Tickets */}
          <section className="bg-portal-surface border border-portal-border rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-portal-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-portal-text flex items-center gap-2">
                  <Clock className="w-4 h-4 text-portal-brand" />
                  <span>Your Tickets</span>
                  {tickets.length > 0 && (
                    <span className="text-[10px] font-mono text-portal-muted bg-portal-inset border border-portal-border px-1.5 py-0.5 rounded-sm tabular-nums">
                      {tickets.length}
                    </span>
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void fetchTickets()}
                disabled={loadingTickets}
                aria-label="Refresh tickets"
                title="Refresh tickets"
                className="p-1.5 bg-portal-inset border border-portal-border rounded-md hover:bg-portal-hover text-portal-secondary hover:text-portal-text transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingTickets ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {ticketsError ? (
              <div role="alert" className="p-5 text-center space-y-2">
                <p className="text-xs text-portal-danger">{ticketsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchTickets()}
                  className="text-xs font-semibold text-portal-brand hover:underline cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : loadingTickets && tickets.length === 0 ? (
              <div className="p-6 text-center text-portal-muted text-xs">
                Loading your tickets…
              </div>
            ) : tickets.length === 0 ? (
              <div className="p-6 text-center text-portal-muted text-xs">
                No tickets submitted yet.
              </div>
            ) : (
              <ul className="divide-y divide-portal-border max-h-72 overflow-y-auto">
                {tickets.map(t => (
                  <li key={t.id} className="p-4 space-y-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-portal-text leading-snug break-words min-w-0">
                        {t.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-wider shrink-0 border ${
                          t.status === "open"
                            ? "bg-portal-accent/10 text-portal-accent border-portal-accent/25"
                            : "bg-portal-brand/10 text-portal-brand border-portal-brand/25"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-portal-secondary line-clamp-2 leading-relaxed">
                      {t.message}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-[10px] text-portal-muted pt-1">
                      <span className="truncate">{t.category}</span>
                      <span className="tabular-nums shrink-0">
                        {formatTicketDate(t.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
