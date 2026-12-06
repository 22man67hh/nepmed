/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Users, 
  Mail, 
  MapPin, 
  Phone, 
  Send, 
  Ticket, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Stethoscope, 
  BookOpen, 
  ShieldAlert, 
  Info 
} from "lucide-react";
import { UserProfile, CMSContent } from "../types";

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

interface AboutUsViewProps {
  userProfile: UserProfile;
  cmsContent: CMSContent;
  dbTeams?: any[];
}

export default function AboutUsView({ userProfile, cmsContent, dbTeams = [] }: AboutUsViewProps) {
  // Contact Form / Ticket Form States
  const [ticketName, setTicketName] = useState(userProfile.name || "");
  const [ticketEmail, setTicketEmail] = useState(userProfile.email || "");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketCategory, setTicketCategory] = useState("General Inquiry");
  const [ticketMessage, setTicketMessage] = useState("");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // Existing Tickets list (fetched from server)
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  // Fetch Tickets
  const fetchTickets = async () => {
    setLoadingTickets(true);
    try {
      const response = await fetch("/api/support/tickets");
      if (response.ok) {
        const data = await response.json();
        setTickets(data);
      }
    } catch (e) {
      console.error("Error fetching tickets:", e);
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");

    if (!ticketName || !ticketEmail || !ticketSubject || !ticketMessage) {
      setErrorMessage("Please fill in all required fields to submit your inquiry.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/support/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ticketName,
          email: ticketEmail,
          subject: ticketSubject,
          category: ticketCategory,
          message: ticketMessage
        })
      });

      if (response.ok) {
        setSuccessMessage("Your message/ticket has been opened successfully! Our medical editorial team will respond to you within 24 hours.");
        setTicketSubject("");
        setTicketMessage("");
        fetchTickets(); // Refresh ticket list
      } else {
        const errData = await response.json();
        setErrorMessage(errData.error || "Failed to submit ticket.");
      }
    } catch (err) {
      setErrorMessage("Network error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Safe fallback to CMS config or default array
  const teamList = dbTeams.length > 0 
    ? dbTeams.filter((t: any) => t.status !== "inactive").map((t: any) => ({
        ...t,
        role: t.designation || t.role,
        avatar: t.image || t.avatarUrl,
        institution: t.hospital || t.institution,
      }))
    : (cmsContent?.editorialTeam || []).filter((member: any) => member.enabled !== false);
  const labels = cmsContent?.aboutUsLabels || {
    heroTitle: "About Us",
    heroDescription: "",
    teamTitle: "Our Eminent Editorial Board",
    contactTitle: "Official Contact Details",
    contactDescription: "",
    officeTitle: "Our Office Address",
    officeText: "",
    emailTitle: "Email Addresses",
    emailText: "",
    phoneTitle: "Phone & Support Hours",
    phoneText: ""
  };

  return (
    <div id="about-us-container" className="portal-page space-y-6 animate-in fade-in duration-200">
      
      {/* Hero Header */}
      <div className="bg-portal-surface border border-portal-border rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-portal-brand/5 rounded-full blur-2xl pointer-events-none" />
        
        <div className="p-4 bg-portal-brand/10 border border-portal-brand/20 text-portal-brand rounded-2xl shrink-0">
          <Info className="w-10 h-10" />
        </div>
        
        <div className="text-center md:text-left">
          <h2 className="text-xl md:text-2xl font-bold text-portal-text font-sans">
            {labels.heroTitle}
          </h2>
          <p className="text-xs md:text-sm text-portal-secondary mt-2 leading-relaxed whitespace-pre-wrap">
            {labels.heroDescription}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Editorial Team List (Left Column) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-portal-brand" />
            <h3 className="text-base font-bold text-portal-text">{labels.teamTitle}</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {teamList.map((member, i) => (
              <div key={i} className="bg-portal-surface border border-portal-border p-5 rounded-2xl flex flex-col items-center text-center hover:border-portal-border transition-colors">
                <img 
                  src={member.avatar} 
                  alt={member.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 bg-portal-surface rounded-xl border border-portal-border p-1 mb-3.5"
                />
                <h4 className="text-sm font-bold text-portal-text leading-snug">{member.name}</h4>
                <p className="text-[11px] text-portal-brand font-medium mt-1">{member.role}</p>
                <p className="text-[10px] text-portal-secondary mt-1.5 leading-normal">{member.institution}</p>
                <div className="mt-3.5 pt-2 border-t border-portal-border w-full">
                  <p className="text-[9px] uppercase font-bold text-portal-muted tracking-wider">Expertise</p>
                  <p className="text-[10px] text-portal-secondary font-mono mt-1 font-sans">{member.specialty}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Contact Coordinates */}
          <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-4">
            <h4 className="text-sm font-bold text-portal-text flex items-center gap-2">
              <MapPin className="w-4 h-4 text-portal-brand" />
              <span>{labels.contactTitle}</span>
            </h4>
            <p className="text-xs text-portal-secondary leading-relaxed">
              {labels.contactDescription}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-portal-brand shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-portal-secondary">{labels.officeTitle}</p>
                  <p className="text-portal-secondary mt-0.5 leading-relaxed text-[11px] whitespace-pre-wrap">
                    {labels.officeText}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-portal-brand shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-portal-secondary">{labels.emailTitle}</p>
                  <p className="text-portal-secondary mt-0.5 text-[11px] whitespace-pre-wrap leading-relaxed">
                    {labels.emailText}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 col-span-1 sm:col-span-2">
                <Phone className="w-4 h-4 text-portal-brand shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-portal-secondary">{labels.phoneTitle}</p>
                  <p className="text-portal-secondary mt-0.5 leading-relaxed text-[11px] whitespace-pre-wrap">
                    {labels.phoneText}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Support Tickets & Send Message Form (Right Column) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="flex items-center gap-2.5">
            <Ticket className="w-5 h-5 text-portal-brand" />
            <h3 className="text-base font-bold text-portal-text">Send Us Message / Open Support Ticket</h3>
          </div>

          <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-5">
            <div className="border-b border-portal-border pb-3">
              <h4 className="text-xs font-bold text-portal-secondary uppercase tracking-widest">Inquiry Ticket Dispatch</h4>
              <p className="text-xs text-portal-secondary mt-1 leading-normal">
                Open a ticket directly to our database. Our editors will review and resolve technical or syllabus questions.
              </p>
            </div>

            {successMessage && (
              <div className="bg-portal-brand/10 border border-portal-brand/20 p-3.5 rounded-xl text-portal-brand text-xs flex items-start gap-2.5 leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-portal-brand shrink-0 mt-0.5" />
                <span>{successMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="bg-portal-danger/10 border border-portal-danger/20 p-3.5 rounded-xl text-portal-danger text-xs flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 text-portal-danger shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleTicketSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-portal-secondary font-semibold mb-1">Your Name</label>
                  <input 
                    type="text" 
                    value={ticketName} 
                    onChange={(e) => setTicketName(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand"
                    placeholder="Dr. Sunil Subedi"
                  />
                </div>
                <div>
                  <label className="block text-portal-secondary font-semibold mb-1">Your Email</label>
                  <input 
                    type="email" 
                    value={ticketEmail} 
                    onChange={(e) => setTicketEmail(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand"
                    placeholder="you@PrepzaNepal.app"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-portal-secondary font-semibold mb-1">Inquiry Topic Category</label>
                  <select 
                    value={ticketCategory} 
                    onChange={(e) => setTicketCategory(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand cursor-pointer font-sans"
                  >
                    <option value="General Inquiry">General Inquiry</option>
                    <option value="Subscription Issue">Subscription & Activation</option>
                    <option value="Technical Bug">Technical & Server Issues</option>
                    <option value="Question Correction">MCQ Correction Feedback</option>
                    <option value="Partnership">Institutional Partnership</option>
                  </select>
                </div>
                <div>
                  <label className="block text-portal-secondary font-semibold mb-1">Subject</label>
                  <input 
                    type="text" 
                    value={ticketSubject} 
                    onChange={(e) => setTicketSubject(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand"
                    placeholder="e.g., Subscription activation issue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-portal-secondary font-semibold mb-1">Describe Your Message / Issue Detail</label>
                <textarea 
                  rows={4} 
                  value={ticketMessage} 
                  onChange={(e) => setTicketMessage(e.target.value)}
                  className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand leading-relaxed"
                  placeholder="Provide precise details here..."
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full portal-primary-button font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span className="w-4 h-4 border-2 border-portal-border border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Secure Message Ticket</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* MY TICKETS MONITOR SECTION */}
          <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-portal-border pb-3">
              <div>
                <h4 className="text-xs font-bold text-portal-text flex items-center gap-2">
                  <Clock className="w-4 h-4 text-portal-brand" />
                  <span>Your Logged Support Tickets</span>
                </h4>
                <p className="text-[10px] text-portal-muted mt-1 leading-normal">
                  Durable server-synced tickets under your email.
                </p>
              </div>
              <button 
                onClick={fetchTickets}
                disabled={loadingTickets}
                className="p-1.5 bg-portal-inset border border-portal-border rounded-lg hover:bg-portal-hover text-portal-secondary hover:text-portal-text transition-all cursor-pointer disabled:opacity-50"
                title="Refresh Tickets"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingTickets ? "animate-spin" : ""}`} />
              </button>
            </div>

            {loadingTickets && tickets.length === 0 ? (
              <div className="text-center py-4 text-portal-muted text-xs">
                Loading support database...
              </div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-5 text-portal-muted text-xs italic">
                No tickets opened yet. Submit the form above to log your first ticket.
              </div>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {tickets.map((t) => (
                  <div key={t.id} className="bg-portal-inset border border-portal-border p-3.5 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-portal-secondary truncate max-w-[150px]">{t.subject}</span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                        t.status === "open" ? "bg-portal-accent/10 text-portal-accent border border-portal-accent/20" : "bg-portal-brand/15 text-portal-brand border border-portal-brand/20"
                      }`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-portal-secondary line-clamp-2 leading-relaxed">{t.message}</p>
                    <div className="flex justify-between items-center text-[9px] text-portal-muted pt-1.5 border-t border-portal-border">
                      <span>Cat: {t.category}</span>
                      <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
