/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Question } from "../types";

interface QuestionNavigatorSliderProps {
  questions: Question[];
  selectedAnswers: Record<string, number>;
  currentIdx: number;
  onSelect: (idx: number) => void;
  sessionMode: "timed" | "tutor";
  hasSubmitted: boolean;
  title?: string;
  subtitle?: string;
  highlightCurrent?: boolean;
  showScrubber?: boolean;
}

export default function QuestionNavigatorSlider({
  questions,
  selectedAnswers,
  currentIdx,
  onSelect,
  sessionMode,
  hasSubmitted,
  title = "Questions Navigator",
  subtitle,
  highlightCurrent = true,
  showScrubber = true
}: QuestionNavigatorSliderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const total = questions.length;
  const showEvaluation = hasSubmitted || sessionMode === "tutor";

  const answeredCount = questions.filter(
    q => selectedAnswers[q.id] !== undefined && selectedAnswers[q.id] !== -1
  ).length;
  const correctCount = showEvaluation
    ? questions.filter(q => selectedAnswers[q.id] === q.correctOptionIndex).length
    : 0;
  const incorrectCount = showEvaluation
    ? questions.filter(
        q =>
          selectedAnswers[q.id] !== undefined &&
          selectedAnswers[q.id] !== -1 &&
          selectedAnswers[q.id] !== q.correctOptionIndex
      ).length
    : 0;

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = trackRef.current;
    if (!el) return;

    const handleScroll = () => updateScrollButtons();
    el.addEventListener("scroll", handleScroll, { passive: true });

    const resizeObserver = new ResizeObserver(() => updateScrollButtons());
    resizeObserver.observe(el);

    return () => {
      el.removeEventListener("scroll", handleScroll);
      resizeObserver.disconnect();
    };
  }, [total, updateScrollButtons]);

  // Smoothly center the active question inside the horizontal strip without scrolling the page vertically
  useEffect(() => {
    if (!highlightCurrent || currentIdx < 0) return;
    const track = trackRef.current;
    if (!track) return;
    const chip = track.querySelector<HTMLButtonElement>(`[data-q-idx="${currentIdx}"]`);
    if (!chip) return;

    const targetLeft = chip.offsetLeft - track.clientWidth / 2 + chip.offsetWidth / 2;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    track.scrollTo({
      left: Math.min(maxScroll, Math.max(0, targetLeft)),
      behavior: "smooth"
    });
  }, [currentIdx, highlightCurrent, total]);

  const scrollTrackBy = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const delta = Math.max(180, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * delta, behavior: "smooth" });
  };

  const safeCurrentIdx = total > 0 ? Math.min(Math.max(0, currentIdx), total - 1) : 0;
  const scrubberPct = total > 1 ? (safeCurrentIdx / (total - 1)) * 100 : 100;

  return (
    <nav
      aria-label={title}
      className="bg-portal-surface border border-portal-border rounded-xl p-3 sm:p-4 shadow-sm space-y-2.5"
    >
      {/* Top Meta Row: Title, Progress Count & Status Legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h4 className="font-bold text-portal-text text-xs sm:text-sm tracking-tight">
            {title}
          </h4>
          <span className="text-[10px] font-mono font-semibold text-portal-muted bg-portal-inset border border-portal-border px-2 py-0.5 rounded-md tabular-nums">
            {answeredCount}/{total} answered
          </span>
          {subtitle && (
            <span className="text-[11px] text-portal-muted hidden sm:inline">
              {subtitle}
            </span>
          )}
        </div>

        {/* Status Legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-portal-muted font-medium">
          {showEvaluation ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-portal-brand/25 border border-portal-brand/60" />
                <span>Correct{hasSubmitted ? ` (${correctCount})` : ""}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-portal-danger/25 border border-portal-danger/60" />
                <span>Incorrect{hasSubmitted ? ` (${incorrectCount})` : ""}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-portal-inset border border-portal-control/60" />
                <span>Left</span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-portal-brand/25 border border-portal-brand/60" />
                <span>Answered</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-portal-inset border border-portal-control/60" />
                <span>Unanswered</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Horizontal Slider Strip */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => scrollTrackBy(-1)}
          disabled={!canScrollLeft}
          aria-label="Scroll questions left"
          className="w-8 h-8 rounded-full border border-portal-border bg-portal-inset hover:bg-portal-hover text-portal-secondary flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-portal-inset"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="relative flex-1 min-w-0">
          {canScrollLeft && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-portal-surface to-transparent z-10"
            />
          )}
          {canScrollRight && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-portal-surface to-transparent z-10"
            />
          )}

          <div
            ref={trackRef}
            className="flex items-center gap-2 overflow-x-auto scroll-smooth py-1.5 px-1 no-scrollbar"
          >
            {questions.map((q, idx) => {
              const rawAns = selectedAnswers[q.id];
              const isAnswered = rawAns !== undefined && rawAns !== -1;
              const isCorrect = rawAns === q.correctOptionIndex;
              const isCurrent = highlightCurrent && idx === currentIdx;

              let statusLabel = "Unanswered";
              let chipStyle =
                "bg-portal-inset text-portal-muted border-portal-border hover:border-portal-control hover:text-portal-text";

              if (showEvaluation && isAnswered) {
                if (isCorrect) {
                  statusLabel = "Correct";
                  chipStyle =
                    "bg-portal-brand/15 text-portal-brand border-portal-brand/40 hover:bg-portal-brand/25";
                } else {
                  statusLabel = "Incorrect";
                  chipStyle =
                    "bg-portal-danger/15 text-portal-danger border-portal-danger/40 hover:bg-portal-danger/25";
                }
              } else if (isAnswered) {
                statusLabel = "Answered";
                chipStyle =
                  "bg-portal-brand/15 text-portal-brand border-portal-brand/40 hover:bg-portal-brand/25";
              } else if (isCurrent) {
                chipStyle = "portal-primary-button border-brand-600 shadow-sm";
              }

              return (
                <button
                  key={q.id || idx}
                  type="button"
                  data-q-idx={idx}
                  onClick={() => onSelect(idx)}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`Question ${idx + 1} (${statusLabel})`}
                  className={`w-9 h-9 rounded-full shrink-0 border text-xs font-bold tabular-nums transition-all cursor-pointer flex items-center justify-center select-none ${chipStyle} ${
                    isCurrent
                      ? "ring-2 ring-portal-brand ring-offset-2 ring-offset-portal-surface scale-105 z-10 font-black"
                      : "hover:scale-105"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollTrackBy(1)}
          disabled={!canScrollRight}
          aria-label="Scroll questions right"
          className="w-8 h-8 rounded-full border border-portal-border bg-portal-inset hover:bg-portal-hover text-portal-secondary flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-portal-inset"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive Slider Scrubber Bar */}
      {showScrubber && total > 1 && (
        <div className="flex items-center gap-2.5 px-1 sm:px-2 pt-0.5">
          <span className="text-[10px] font-mono text-portal-muted tabular-nums shrink-0">
            Q1
          </span>
          <input
            type="range"
            min={0}
            max={total - 1}
            step={1}
            value={safeCurrentIdx}
            onChange={(e) => onSelect(Number(e.target.value))}
            aria-label="Slide to jump between questions"
            aria-valuetext={`Question ${safeCurrentIdx + 1} of ${total}`}
            className="question-slider-range flex-1 min-w-0 cursor-pointer"
            style={{
              background: `linear-gradient(to right, var(--portal-brand) 0%, var(--portal-brand) ${scrubberPct}%, var(--portal-inset) ${scrubberPct}%, var(--portal-inset) 100%)`
            }}
          />
          <span className="text-[10px] font-mono text-portal-muted tabular-nums shrink-0">
            Q{total}
          </span>
        </div>
      )}
    </nav>
  );
}
