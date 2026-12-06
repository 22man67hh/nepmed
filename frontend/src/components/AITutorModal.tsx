/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Sparkles, X, BrainCircuit, ShieldAlert, GraduationCap, Copy, Check } from "lucide-react";
import { Question } from "../types";

interface AITutorModalProps {
  question: Question | null;
  onClose: () => void;
}

export default function AITutorModal({ question, onClose }: AITutorModalProps) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!question) return;

    const fetchExplanation = async () => {
      setLoading(true);
      setError("");
      setResponse("");

      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionText: question.questionText,
            options: question.options,
            explanation: question.explanation,
            subject: question.subject || "General Medical Science"
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to call Gemini AI Medical Tutor.");
        }
        setResponse(data.text || "No response text was generated.");
      } catch (err: any) {
        console.error("AI Tutor Error:", err);
        setError(err.message || "An unexpected error occurred while contacting the AI Medical Tutor.");
      } finally {
        setLoading(false);
      }
    };

    fetchExplanation();
  }, [question]);

  if (!question) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Simple, elegant Markdown formatting custom renderer to keep visual quality crisp and perfect
  const renderFormattedContent = (text: string) => {
    if (!text) return null;

    const lines = text.split("\n");
    return lines.map((line, idx) => {
      // Headers
      if (line.startsWith("### ")) {
        return (
          <h5 key={idx} className="text-sm font-extrabold text-portal-text mt-4 mb-2 border-b border-portal-border pb-1 flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-portal-brand" />
            {line.replace("### ", "")}
          </h5>
        );
      }
      if (line.startsWith("## ")) {
        return (
          <h4 key={idx} className="text-base font-black text-portal-text mt-5 mb-2 border-b border-portal-border pb-1 flex items-center gap-2">
            <GraduationCap className="w-4.5 h-4.5 text-portal-brand" />
            {line.replace("## ", "")}
          </h4>
        );
      }
      if (line.startsWith("# ")) {
        return (
          <h3 key={idx} className="text-lg font-black text-portal-text mt-6 mb-3 border-b border-portal-brand/20 pb-1">
            {line.replace("# ", "")}
          </h3>
        );
      }

      // Bullet points
      if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
        const itemText = line.trim().substring(2);
        return (
          <li key={idx} className="text-xs text-portal-secondary ml-4 list-disc pl-1 mb-1.5 leading-relaxed">
            {parseBoldText(itemText)}
          </li>
        );
      }

      // Standard paragraphs
      if (line.trim() === "") return <div key={idx} className="h-2" />;

      return (
        <p key={idx} className="text-xs text-portal-secondary leading-relaxed mb-2.5">
          {parseBoldText(line)}
        </p>
      );
    });
  };

  // Helper to parse bold markdown syntax **text**
  const parseBoldText = (text: string) => {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, i) => {
      if (i % 2 === 1) {
        return <strong key={i} className="text-portal-brand font-extrabold">{part}</strong>;
      }
      return part;
    });
  };

  return (
    <div className="fixed inset-0 bg-portal-scrim backdrop-blur-sm flex justify-end z-50">
      <div className="w-full max-w-lg bg-portal-surface border-l border-portal-border h-screen flex flex-col justify-between shadow-2xl relative">
        
        {/* Header */}
        <div className="p-4 border-b border-portal-border bg-portal-inset flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-portal-brand/10 border border-portal-brand/20 rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-portal-brand animate-pulse" />
            </span>
            <div>
              <h4 className="font-bold text-portal-text text-sm">AI Medical Tutor</h4>
              <p className="text-[10px] text-portal-muted uppercase font-bold tracking-wider mt-0.5">Gemini-Powered Smart Insights</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-portal-muted hover:text-portal-text p-1 rounded-lg hover:bg-portal-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable explanation body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          
          {/* Active Question Summary Card */}
          <div className="p-3.5 bg-portal-inset border border-portal-border rounded-xl">
            <span className="text-[9px] font-black uppercase tracking-wider text-portal-muted block mb-1">
              Active Question Concept
            </span>
            <p className="text-xs font-semibold text-portal-text leading-snug">
              {question.questionText}
            </p>
          </div>

          {/* Load/Response Status */}
          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center text-center gap-4">
              <span className="w-10 h-10 border-4 border-portal-brand border-t-transparent rounded-full animate-spin" />
              <div>
                <p className="text-xs font-semibold text-portal-secondary">Synthesizing Clinical Concepts...</p>
                <p className="text-[10px] text-portal-muted mt-1 max-w-[280px]">
                  Consulting high-yield past papers, pharmacology acts, and therapeutic regimens.
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="p-4 bg-portal-danger/15 border border-portal-danger/10 rounded-xl text-center">
              <ShieldAlert className="w-8 h-8 text-portal-danger mx-auto mb-2" />
              <p className="text-xs font-semibold text-portal-danger mb-1">AI Tutor Service Offline</p>
              <p className="text-[10px] text-portal-muted leading-relaxed">
                {error}
              </p>
            </div>
          ) : (
            <div className="space-y-1 select-text">
              {renderFormattedContent(response)}
            </div>
          )}

        </div>

        {/* Footer actions */}
        {response && !loading && !error && (
          <div className="p-4 border-t border-portal-border bg-portal-inset flex justify-between items-center">
            <span className="text-[10px] text-portal-muted font-semibold font-mono">
              Model: gemini-3.5-flash
            </span>
            <button
              onClick={handleCopy}
              className="bg-portal-surface hover:bg-portal-hover text-portal-secondary font-semibold text-xs py-1.5 px-3 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer border border-portal-border"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-portal-brand" />
                  Copied Notes!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy study Notes
                </>
              )}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
