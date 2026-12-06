/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Bookmark, Trash2, HelpCircle, GraduationCap, BookOpen, ChevronRight } from "lucide-react";
import { BookmarkedQuestion } from "../types";

interface BookmarksViewProps {
  bookmarks: BookmarkedQuestion[];
  onRemoveBookmark: (qId: string) => void;
  onSelectSet: (setId: string) => void;
}

export default function BookmarksView({
  bookmarks,
  onRemoveBookmark,
  onSelectSet
}: BookmarksViewProps) {
  const [activeTab, setActiveTab] = useState<string>("all");

  const uniqueExamTypes = Array.from(new Set(bookmarks.map(b => b.examType)));

  const filteredBookmarks = bookmarks.filter(b => {
    if (activeTab === "all") return true;
    return b.examType === activeTab;
  });

  const examLabels: { [key: string]: string } = {
    "mec-ug": "MEC-UG",
    "mec-pg": "MEC-PG",
    "nmcle": "NMCLE",
    "ku-mcq": "KU MCQ",
    "loksewa": "Loksewa"
  };

  return (
    <div className="portal-page space-y-6 text-portal-text">
      
      {/* Header */}
      <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl">
        <h2 className="text-3xl font-black text-portal-text tracking-tight flex items-center gap-3">
          <Bookmark className="w-8 h-8 text-portal-accent fill-current" />
          Saved Medical Questions
        </h2>
        <p className="text-portal-muted text-sm mt-1">
          Your personal medical library. Revise saved clinical questions, diagnostic puzzles, and government health acts at any time.
        </p>
      </div>

      {bookmarks.length > 0 ? (
        <div className="space-y-6">
          
          {/* Exam Switcher Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === "all" 
                  ? "bg-portal-surface text-portal-text border border-portal-border"
                  : "text-portal-muted hover:text-portal-text"
              }`}
            >
              All Bookmarks ({bookmarks.length})
            </button>
            {uniqueExamTypes.map(type => (
              <button
                key={type}
                onClick={() => setActiveTab(type)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === type 
                    ? "bg-portal-surface text-portal-text border border-portal-border"
                    : "text-portal-muted hover:text-portal-text"
                }`}
              >
                {examLabels[type] || type.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Bookmarks list */}
          <div className="space-y-4">
            {filteredBookmarks.map((bookmark) => (
              <div 
                key={bookmark.questionId}
                className="bg-portal-surface border border-portal-border rounded-xl p-5 hover:border-portal-border transition-all space-y-4"
              >
                {/* Meta Row */}
                <div className="flex justify-between items-center gap-4 border-b border-portal-border pb-3">
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase tracking-wider text-portal-accent bg-portal-accent/15 border border-portal-accent/10 px-2 py-0.5 rounded mr-2.5">
                      {examLabels[bookmark.examType] || bookmark.examType.toUpperCase()}
                    </span>
                    <span className="text-xs text-portal-muted font-medium truncate" title={bookmark.setName}>
                      Origin Set: <strong className="text-portal-muted font-semibold">{bookmark.setName}</strong>
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onSelectSet(bookmark.setId)}
                      className="text-[10px] font-bold text-portal-muted hover:text-portal-text bg-portal-surface hover:bg-portal-hover border border-portal-border px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      Jump to Set <ChevronRight className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onRemoveBookmark(bookmark.questionId)}
                      className="text-portal-danger hover:text-portal-danger p-1.5 rounded-lg hover:bg-portal-hover border border-transparent hover:border-portal-border cursor-pointer"
                      title="Remove Bookmark"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Question Text */}
                <h4 className="text-sm sm:text-base font-bold text-portal-text tracking-tight leading-snug">
                  {bookmark.questionText}
                </h4>

                {/* Question Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {bookmark.options.map((opt, optIdx) => {
                    const isCorrect = optIdx === bookmark.correctOptionIndex;
                    return (
                      <div 
                        key={optIdx}
                        className={`p-3 rounded-lg border ${
                          isCorrect 
                            ? "bg-portal-brand/10 border-portal-brand/30 text-portal-brand font-semibold"
                            : "bg-portal-inset border-portal-border text-portal-muted"
                        }`}
                      >
                        <span className="font-bold mr-2">{String.fromCharCode(65 + optIdx)})</span>
                        {opt}
                      </div>
                    );
                  })}
                </div>

                {/* Solution Explanation */}
                <div className="p-3.5 bg-portal-inset border border-portal-border rounded-lg">
                  <h5 className="text-[10px] font-bold text-portal-secondary uppercase tracking-wider mb-1 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-portal-brand" /> Reference Explanation
                  </h5>
                  <p className="text-xs text-portal-muted leading-relaxed">
                    {bookmark.explanation}
                  </p>
                </div>
              </div>
            ))}
          </div>

        </div>
      ) : (
        <div className="bg-portal-surface border border-portal-border rounded-2xl p-16 text-center text-portal-muted">
          <HelpCircle className="w-16 h-16 text-portal-muted mx-auto mb-4" />
          <h3 className="text-lg font-bold text-portal-secondary">Your Medical Vault is Empty</h3>
          <p className="text-xs text-portal-muted mt-1.5 max-w-sm mx-auto leading-relaxed">
            While taking mock exams or past question sets, click the bookmark icon on any challenging question to save it here for swift revision.
          </p>
        </div>
      )}

    </div>
  );
}
