/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  MessageSquare,
  Send,
  User,
  Clock,
  HelpCircle,
  Plus,
  Search,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  ChevronDown,
  X
} from "lucide-react";
import { forumApi, type ForumCategory } from "../forumApi";

interface ForumReply {
  id: number;
  content: string;
  author: { name: string; role: string } | null;
  created_at: string;
}

interface ForumThread extends ForumReply {
  title: string;
  category: Pick<ForumCategory, "id" | "name">;
  forum_replies: ForumReply[];
  is_locked: boolean;
}

export default function ForumView() {
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [postError, setPostError] = useState("");
  const [isCreatingThread, setIsCreatingThread] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newContent, setNewContent] = useState("");
  const [threadSubmitting, setThreadSubmitting] = useState(false);
  const [expandedThreadId, setExpandedThreadId] = useState<number | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<number, string>>({});
  const [replySubmittingId, setReplySubmittingId] = useState<number | null>(null);
  const [replyError, setReplyError] = useState("");
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== searchQuery.trim()) {
        setSearch(searchQuery.trim());
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery, search]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    const params = new URLSearchParams({ page: String(page) });
    if (search) params.set("search", search);
    if (selectedCategory) params.set("category_id", selectedCategory);

    async function load() {
      try {
        const [areas, feed] = await Promise.all([
          forumApi<ForumCategory[]>("forum-categories", undefined, signal),
          forumApi<{data: ForumThread[]; last_page: number}>("forum-threads?" + params, undefined, signal),
        ]);
        if (signal.aborted) return;
        setCategories(areas);
        if (selectedCategory && !areas.some(area => String(area.id) === selectedCategory)) {
          setSelectedCategory("");
          setPage(1);
        }
        setThreads(feed.data);
        setLastPage(feed.last_page);
        if (page > feed.last_page) setPage(feed.last_page);
        setError("");
      } catch (err) {
        if (!signal.aborted) setError((err as Error).message);
      } finally {
        if (!signal.aborted) {
          setLoading(false);
          timer = window.setTimeout(load, 4000);
        }
      }
    }
    setLoading(true);
    setThreads([]);
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [selectedCategory, search, page, revision]);

  const validCategory = categories.some(area => String(area.id) === newCategory);
  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!validCategory || threadSubmitting) return;
    setThreadSubmitting(true);
    setPostError("");
    try {
      await forumApi("forum-threads", { title: newTitle.trim(), content: newContent.trim(), forum_category_id: Number(newCategory) });
      setNewTitle("");
      setNewContent("");
      setIsCreatingThread(false);
      setSelectedCategory(newCategory);
      setSearchQuery("");
      setSearch("");
      setPage(1);
      refresh();
    } catch (err) {
      setPostError((err as Error).message);
    } finally {
      setThreadSubmitting(false);
    }
  }

  async function handlePostReply(threadId: number) {
    const content = replyTextMap[threadId]?.trim();
    if (!content || replySubmittingId !== null) return;
    setReplySubmittingId(threadId);
    setReplyError("");
    try {
      await forumApi("forum-replies", { forum_thread_id: threadId, content });
      setReplyTextMap(prev => ({ ...prev, [threadId]: "" }));
      refresh();
    } catch (err) {
      setReplyError((err as Error).message);
    } finally {
      setReplySubmittingId(null);
    }
  }

  return (
    <div id="forum-container" className="portal-page space-y-6 animate-in fade-in duration-200">

      {/* Forum Banner Header */}
      <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">

          <h2 className="text-xl font-bold text-portal-text tracking-tight font-sans flex items-center gap-2.5 mt-1">
            <MessageSquare className="w-5.5 h-5.5 text-portal-brand" />
            <span>Interactive Candidates Forum</span>
          </h2>
          <p className="text-portal-muted text-xs leading-relaxed max-w-xl font-sans">
            Ask licensing board questions, reply to other candidates in real-time, share high-yield clinical mnemonics, and interact with the NepMed MCQ Editorial Board.
          </p>
        </div>

        <button
          disabled={!categories.length}
          onClick={() => {
            setNewCategory(selectedCategory || String(categories[0].id));
            setPostError("");
            setIsCreatingThread(true);
          }}
          className="portal-primary-button disabled:opacity-50 font-bold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-emerald-500/15 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Ask Board Question</span>
        </button>
      </div>

      {/* Categories Toolbar & Search */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">

        {/* Search Input */}
        <div className="md:col-span-4 relative">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-portal-muted">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            maxLength={255} placeholder="Search discussion threads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-portal-surface border border-portal-border rounded-xl py-2.5 pl-9 pr-4 text-xs text-portal-text placeholder:text-portal-muted focus:outline-none focus:border-portal-brand transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-portal-muted hover:text-portal-text"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Polling controller */}
        <div className="md:col-span-8 flex flex-wrap items-center justify-end gap-2 text-xs">


          <button
            onClick={refresh}
            disabled={loading}
            className="bg-portal-surface hover:bg-portal-hover border border-portal-border text-portal-secondary px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Force Reload</span>
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-rose-500">{error}</p>}
      {!loading && !error && !categories.length && <p className="text-sm text-portal-muted">No forum categories are available yet.</p>}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        {[{id: "", name: "All Areas"}, ...categories].map((cat) => (
          <button
            key={cat.id}
            onClick={() => { setSelectedCategory(String(cat.id)); setPage(1); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-all cursor-pointer border ${
              selectedCategory === String(cat.id)
                ? "bg-portal-brand/10 text-portal-brand border-portal-brand/20"
                : "bg-portal-surface text-portal-muted border-portal-border hover:text-portal-text hover:border-portal-border"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* ---------------- NEW QUESTION THREAD MODAL ---------------- */}
      {isCreatingThread && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-portal-scrim backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-portal-surface border border-portal-border w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4 text-portal-text">
            <div className="flex justify-between items-center pb-2 border-b border-portal-border">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-portal-brand" />
                <h3 className="text-base font-bold text-portal-text font-sans">Ask Candidate Community</h3>
              </div>
              <button
                onClick={() => setIsCreatingThread(false)}
                className="text-portal-muted hover:text-portal-text p-1 hover:bg-portal-hover rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateThread} className="space-y-4 text-xs">
              <div>
                <label className="block text-portal-muted font-semibold mb-1">Question Title / Summary</label>
                <input
                  type="text"
                  required maxLength={255} value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand"
                  placeholder="e.g., What is the most common cause of neonatal mortality in Nepal?"
                />
              </div>

              <div>
                <label className="block text-portal-muted font-semibold mb-1">Subject Category</label>
                <select
                  required value={validCategory ? newCategory : ""}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand cursor-pointer font-sans"
                >
                  <option value="" disabled>Select an available category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-portal-muted font-semibold mb-1">Provide Detailed Explanation / Context</label>
                <textarea
                  rows={4}
                  required maxLength={16000} value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-portal-text focus:outline-none focus:border-portal-brand leading-relaxed font-sans"
                  placeholder="Describe your confusion, mention alternative options or references here..."
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-portal-border">
                <button
                  type="button"
                  onClick={() => setIsCreatingThread(false)}
                  className="bg-portal-surface hover:bg-portal-hover text-portal-text font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={threadSubmitting || !validCategory || !newTitle.trim() || !newContent.trim()}
                  className="portal-primary-button font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/15 disabled:opacity-50"
                >
                  {threadSubmitting ? "Posting..." : "Post Question"}
                </button>
              </div>
              {postError && <p role="alert" className="text-rose-500">{postError}</p>}
            </form>
          </div>
        </div>
      )}

      {/* ---------------- FORUM THREADS FEED ---------------- */}
      <div className="space-y-4">
        {loading ? <p role="status" className="text-sm text-portal-muted">Loading discussions…</p> :
          !threads.length && (error || !categories.length) ? null : threads.length === 0 ? (
          <div className="bg-portal-surface border border-portal-border p-8 text-center rounded-2xl">
            <MessageSquare className="w-8 h-8 text-portal-muted mx-auto mb-2.5" />
            <p className="text-portal-muted text-xs italic">No discussion threads found in this category.</p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="text-portal-brand hover:underline text-xs font-semibold mt-2 bg-transparent border-0 cursor-pointer"
              >
                Clear Search Filter
              </button>
            )}
          </div>
        ) : (
          threads.map((thread) => {
            const isExpanded = expandedThreadId === thread.id;
            const repliesCount = thread.forum_replies ? thread.forum_replies.length : 0;
            const hasVerifiedReply = thread.forum_replies && thread.forum_replies.some(r => r.author?.role === "admin");

            return (
              <div
                key={thread.id}
                className="bg-portal-surface border border-portal-border rounded-2xl p-5 hover:border-portal-border transition-all space-y-4"
              >

                {/* Thread Top Info */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(thread.author?.name ?? "Deleted user")}`}
                      alt={thread.author?.name ?? "Deleted user"}
                      className="w-10 h-10 bg-portal-surface rounded-xl border border-portal-border p-0.5"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-portal-text font-sans">{thread.author?.name ?? "Deleted user"}</span>
                        {thread.author?.role === "admin" && (
                          <span className="bg-portal-brand/10 text-portal-brand text-[9px] font-bold px-1.5 py-0.5 rounded border border-portal-brand/20 uppercase flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-2.5 h-2.5 text-portal-brand" />
                            <span>Editorial Board</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-portal-muted mt-0.5 font-sans">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(thread.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="bg-portal-inset border border-portal-border text-portal-muted text-[10px] font-bold px-2.5 py-1 rounded-lg">
                    {thread.category.name}
                  </span>
                </div>

                {/* Question Content */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-portal-text font-sans leading-snug">{thread.title}</h3>
                  <p className="text-xs text-portal-secondary leading-relaxed font-sans whitespace-pre-wrap">{thread.content}</p>
                </div>

                {/* Footer Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-portal-border text-xs">
                  <button
                    onClick={() => setExpandedThreadId(isExpanded ? null : thread.id)}
                    className="flex items-center gap-2 text-portal-muted hover:text-portal-text transition-colors cursor-pointer text-xs"
                  >
                    <MessageSquare className="w-4 h-4 text-portal-brand shrink-0" />
                    <span className="font-semibold text-[11px]">
                      {repliesCount} {repliesCount === 1 ? "Reply" : "Replies"}
                    </span>
                    {hasVerifiedReply && (
                      <span className="bg-portal-brand/10 text-portal-brand text-[9px] font-bold px-1.5 py-0.2 rounded shrink-0">
                        Answered by Faculty
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ml-0.5 ${isExpanded ? "rotate-180" : ""}`} />
                  </button>

                  <button
                    onClick={() => setExpandedThreadId(thread.id)}
                    className="text-portal-brand hover:text-portal-brand font-bold transition-all text-[11px] cursor-pointer"
                  >
                    {thread.is_locked ? "Locked" : "Reply to Question →"}
                  </button>
                </div>

                {/* ---------------- EXPANDED THREAD REPLIES & DISPATCH ---------------- */}
                {isExpanded && (
                  <div className="pt-4 border-t border-portal-border space-y-4 animate-in slide-in-from-top-3 duration-200">

                    {/* Replies list */}
                    {repliesCount > 0 ? (
                      <div className="space-y-3 pl-2 border-l-2 border-portal-border max-h-96 overflow-y-auto">
                        {thread.forum_replies.map((reply) => (
                          <div key={reply.id} className="bg-portal-inset p-3.5 rounded-xl space-y-2 border border-portal-border">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <img
                                  src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(reply.author?.name ?? "Deleted user")}`}
                                  alt={reply.author?.name ?? "Deleted user"}
                                  className="w-6.5 h-6.5 bg-portal-surface rounded-lg"
                                />
                                <span className="text-[11px] font-bold text-portal-secondary font-sans">{reply.author?.name ?? "Deleted user"}</span>
                                {reply.author?.role === "admin" && (
                                  <span className="bg-portal-brand/10 text-portal-brand text-[8px] font-bold px-1.5 py-0.1 border border-portal-brand/20 rounded uppercase flex items-center gap-0.5">
                                    <CheckCircle2 className="w-2 h-2" /> Verified Faculty
                                  </span>
                                )}
                              </div>
                              <span className="text-[9px] text-portal-muted font-sans flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                {new Date(reply.created_at).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-[11px] text-portal-secondary leading-relaxed font-sans whitespace-pre-wrap">{reply.content}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-portal-muted italic pl-3 leading-normal">
                        No candidate replies yet. Be the first to answer this question!
                      </p>
                    )}

                    {replyError && <p role="alert" className="text-xs text-rose-500">{replyError}</p>}
                    {!thread.is_locked && (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        disabled={replySubmittingId === thread.id} maxLength={16000} placeholder="Write your clinical answer/reply..."
                        value={replyTextMap[thread.id] || ""}
                        onChange={(e) => setReplyTextMap(prev => ({ ...prev, [thread.id]: e.target.value }))}
                        className="flex-1 bg-portal-inset border border-portal-border rounded-xl px-3 py-2 text-xs text-portal-text placeholder:text-portal-muted focus:outline-none focus:border-portal-brand font-sans"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handlePostReply(thread.id);
                        }}
                      />
                      <button
                        onClick={() => handlePostReply(thread.id)}
                        disabled={replySubmittingId !== null || !replyTextMap[thread.id]?.trim()}
                        className="portal-primary-button font-bold px-4 py-2 rounded-xl text-xs flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {replySubmittingId === thread.id ? (
                          <span className="w-3.5 h-3.5 border-2 border-portal-border border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <Send className="w-3 h-3" />
                            <span>Reply</span>
                          </>
                        )}
                      </button>
                    </div>)}

                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

      {lastPage > 1 && (
        <nav aria-label="Discussion pages" className="flex items-center justify-center gap-4 text-xs text-portal-text">
          <button className="disabled:opacity-40" disabled={loading || page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button className="disabled:opacity-40" disabled={loading || page >= lastPage} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}
