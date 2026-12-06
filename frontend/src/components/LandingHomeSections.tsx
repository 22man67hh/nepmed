import { useState, type ComponentProps } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, ChevronDown, ChevronLeft, ChevronRight, Clock, FileText, GraduationCap, HelpCircle, Quote, Star } from "lucide-react";
import type { readLandingContent } from "../landingContent";
import type { Exam, QuestionSet } from "../types";
import ExamImage from "./ExamImage";
import { LeadershipCards } from "./LeadershipCards";

interface LandingHomeSectionsProps {
  content: ReturnType<typeof readLandingContent>;
  exams: Exam[];
  papers: QuestionSet[];
  leadership: ComponentProps<typeof LeadershipCards>["editorialTeam"];
  isDark: boolean;
  onExam: (id: string) => void;
  onExams?: () => void;
  onPapers?: () => void;
  onLogin: () => void;
  onSignUp: () => void;
}

export default function LandingHomeSections({
  content, exams, papers, leadership, isDark, onExam, onExams, onPapers, onLogin, onSignUp
}: LandingHomeSectionsProps) {
  const [openFaqId, setOpenFaqId] = useState<string | null | undefined>(undefined);
  const [reviewIndex, setReviewIndex] = useState(0);
  const featuredExams = exams.slice(0, exams.length === 2 ? 2 : 1);
  const otherExams = exams.slice(featuredExams.length, 6);
  const review = content.testimonials[reviewIndex % content.testimonials.length];
  const activeFaqId = openFaqId === undefined ? content.faqs[0]?.id : openFaqId;

  function moveReview(offset: number) {
    setReviewIndex(previous => (previous + offset + content.testimonials.length) % content.testimonials.length);
  }

  return (
    <div className="landing-home space-y-14 sm:space-y-20 lg:space-y-24">
      <section aria-labelledby="landing-exams-title" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 id="landing-exams-title" className="landing-home-heading">{content.examSectionTitle}</h2>
            <p className="landing-home-description">{content.examSectionDescription}</p>
          </div>
          {exams.length > 0 && onExams && (
            <button type="button" onClick={onExams} className="landing-home-outline">
              View all {exams.length} exams <ArrowUpRight aria-hidden className="size-4 shrink-0" />
            </button>
          )}
        </div>
        {exams.length > 0 ? (
          <div className={`grid gap-4 ${featuredExams.length === 2 ? "md:grid-cols-2" : otherExams.length > 0 ? "lg:grid-cols-[1.25fr_1fr]" : ""}`}>
            {featuredExams.map(featuredExam => (
              <button
                type="button"
                key={featuredExam.id}
                onClick={() => onExam(String(featuredExam.id))}
                className="landing-featured-exam group relative isolate flex min-h-72 w-full min-w-0 items-end overflow-hidden rounded-3xl p-5 text-left sm:min-h-88 sm:p-8"
              >
                <ExamImage
                  image={featuredExam.image}
                  className="absolute inset-0 -z-10 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
                  fallback={<GraduationCap aria-hidden className="absolute right-5 top-4 -z-10 size-32 text-teal-300/30 sm:right-8 sm:size-44" />}
                />
                <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-slate-950 via-slate-950/85 to-slate-950/10" />
                <div className="min-w-0 space-y-2.5">
                  <h3 className="text-2xl font-extrabold leading-tight text-white sm:text-4xl">{featuredExam.name}</h3>
                  {featuredExam.description && <p className="max-w-xl text-sm leading-relaxed text-slate-200">{featuredExam.description}</p>}
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-teal-300">
                    {content.examCardButton} <ArrowRight aria-hidden className="size-4 shrink-0" />
                  </span>
                </div>
              </button>
            ))}
            {otherExams.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {otherExams.map(exam => (
                  <button type="button" key={exam.id} onClick={() => onExam(String(exam.id))} className="landing-home-card landing-home-interactive group flex min-w-0 items-center gap-3 rounded-2xl p-3 text-left sm:gap-4">
                    <span className="landing-home-icon grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl sm:size-14">
                      <ExamImage image={exam.image} className="size-full object-cover" fallback={<BookOpen aria-hidden className="size-5" />} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{exam.name}</span>
                      {exam.description && <span className="landing-home-muted mt-0.5 line-clamp-2 block text-sm">{exam.description}</span>}
                    </span>
                    <ArrowUpRight aria-hidden className="landing-emerald size-4 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : <p className="landing-home-muted text-sm">No exams available yet.</p>}
      </section>

      <section aria-labelledby="landing-papers-title" className="landing-paper-band grid items-center gap-6 rounded-3xl border px-4 py-6 sm:px-7 sm:py-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-10 lg:px-9">
        <div className="min-w-0">
          <FileText aria-hidden className="landing-emerald mb-4 size-7" />
          <h2 id="landing-papers-title" className="landing-home-heading">{content.questionBankTitle}</h2>
          <p className="landing-home-description">{content.questionBankDescription}</p>
          {onPapers && (
            <button type="button" className="landing-home-outline mt-5" onClick={onPapers}>
              {content.allQuestionSetsButton} <ArrowUpRight aria-hidden className="size-4 shrink-0" />
            </button>
          )}
        </div>
        {papers.length > 0 && (
          <ul className="landing-home-card min-w-0 divide-y divide-(--landing-border) overflow-hidden rounded-2xl">
            {papers.slice(0, 6).map(paper => {
              const exam = exams.find(item => String(item.id) === String(paper.exam_id) || item.slug === paper.examType);
              const count = paper.questionCount ?? paper.questions.length;
              const actionLabel = paper.isFree ? content.examTryFreeButton : content.examUnlockButton;
              return (
                <li key={paper.id}>
                  <button type="button" onClick={onSignUp} aria-label={`${actionLabel} ${paper.title}`.trim()} className="landing-paper-row flex w-full min-w-0 items-center gap-3 p-3.5 text-left sm:gap-4 sm:px-5">
                    <span className="landing-home-icon grid size-10 shrink-0 place-items-center rounded-xl">
                      {paper.type === "past-year" ? <BookOpen aria-hidden className="size-4" /> : <FileText aria-hidden className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold sm:text-base">{paper.title}</span>
                      <span className="landing-home-muted mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        {exam && <span>{exam.name}</span>}
                        {count > 0 && <span>{count} MCQs</span>}
                        {paper.durationMinutes > 0 && <span className="inline-flex items-center gap-1"><Clock aria-hidden className="size-3" />{paper.durationMinutes} min</span>}
                      </span>
                    </span>
                    <span className="landing-emerald flex shrink-0 items-center gap-1.5 text-xs font-bold">
                      <span className="hidden sm:inline">{actionLabel}</span>
                      <ArrowRight aria-hidden className="size-4" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {review && (
        <section aria-labelledby="landing-reviews-title" className="grid items-center gap-6 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <div className="min-w-0">
            {content.reviewRating && (
              <div className="landing-amber mb-3 inline-flex items-center gap-2 text-sm font-semibold">
                <Star aria-hidden className="size-4 shrink-0 fill-current" />{content.reviewRating}
              </div>
            )}
            <h2 id="landing-reviews-title" className="landing-home-heading">{content.reviewSectionTitle}</h2>
            <p className="landing-home-description">{content.reviewSectionDescription}</p>
            {content.testimonials.length > 1 && (
              <div className="mt-5 flex items-center gap-2">
                <button type="button" className="landing-home-outline landing-review-arrow" onClick={() => moveReview(-1)} aria-label="Previous testimonial">
                  <ChevronLeft aria-hidden className="size-4" />
                </button>
                <button type="button" className="landing-home-outline landing-review-arrow" onClick={() => moveReview(1)} aria-label="Next testimonial">
                  <ChevronRight aria-hidden className="size-4" />
                </button>
                <span className="landing-home-muted ml-2 text-xs font-semibold tabular-nums">{reviewIndex % content.testimonials.length + 1} / {content.testimonials.length}</span>
              </div>
            )}
          </div>
          <figure className="landing-home-card min-w-0 rounded-3xl p-5 sm:p-8" aria-live="polite">
            <div className="mb-4 flex items-center justify-between gap-3">
              <Quote aria-hidden className="landing-emerald size-9" />
              <span aria-label={`Rated ${review.rating} out of 5`} role="img" className="landing-amber inline-flex gap-1">
                {Array.from({ length: review.rating }, (_, index) => <Star key={index} aria-hidden className="size-4 fill-current" />)}
              </span>
            </div>
            <blockquote className="text-base font-medium leading-relaxed sm:text-xl">“{review.review}”</blockquote>
            <figcaption className="mt-5 flex items-center gap-3 border-t border-(--landing-border) pt-4">
              <span aria-hidden className="landing-home-icon grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold">
                {review.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("")}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold">{review.name}</div>
                <div className="landing-home-muted mt-0.5 text-xs">{review.roleOrExam}</div>
              </div>
            </figcaption>
          </figure>
        </section>
      )}

      {leadership && leadership.length > 0 && (
        <section aria-labelledby="landing-team-title" className="space-y-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="landing-team-title" className="landing-home-heading">{content.teamSectionTitle}</h2>
            <p className="landing-home-description">{content.teamSectionDescription}</p>
          </div>
          <LeadershipCards editorialTeam={leadership} isDark={isDark} />
        </section>
      )}

      {content.faqs.length > 0 && (
        <section aria-labelledby="landing-faq-title" className="grid gap-5 border-t border-(--landing-border) pt-8 sm:pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <div className="min-w-0">
            <HelpCircle aria-hidden className="landing-emerald mb-3 size-7" />
            <h2 id="landing-faq-title" className="landing-home-heading">{content.faqSectionTitle}</h2>
            <p className="landing-home-description">{content.faqSectionDescription}</p>
          </div>
          <div className="space-y-2">
            {content.faqs.map((faq, index) => {
              const isOpen = faq.id === activeFaqId;
              const answerId = `landing-faq-answer-${index}`;
              return (
                <div key={faq.id} className="landing-home-card rounded-xl">
                  <button type="button" aria-expanded={isOpen} aria-controls={answerId} onClick={() => setOpenFaqId(isOpen ? null : faq.id)} className="flex w-full items-center justify-between gap-3 rounded-xl p-4 text-left text-sm font-bold sm:px-5">
                    {faq.question}
                    <ChevronDown aria-hidden className={`landing-emerald size-4 shrink-0 motion-safe:transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <div id={answerId} hidden={!isOpen} className="landing-home-muted px-4 pb-4 text-sm leading-relaxed sm:px-5">{faq.answer}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="landing-signup-title" className="landing-signup-band relative isolate overflow-hidden rounded-3xl px-5 py-9 sm:p-10 lg:p-12">
        <ArrowDownRight aria-hidden className="pointer-events-none absolute -bottom-10 -right-10 -z-10 hidden size-72 text-teal-300/20 sm:block" />
        <div className="max-w-2xl">
          <h2 id="landing-signup-title" className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">{content.signupTitle}</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">{content.signupDescription}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={onSignUp} className="inline-flex items-center gap-2 rounded-xl bg-emerald-300 px-5 py-3 text-left text-sm font-extrabold text-slate-950 hover:bg-emerald-200">
              {content.signupButton} <ArrowRight aria-hidden className="size-4 shrink-0" />
            </button>
            <button type="button" onClick={onLogin} className="rounded-xl border border-teal-200/45 bg-slate-950/55 px-5 py-3 text-left text-sm font-bold text-white hover:bg-slate-950/85">{content.loginButton}</button>
          </div>
        </div>
      </section>
    </div>
  );
}
