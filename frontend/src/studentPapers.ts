import type { Exam, QuestionSet, UserProfile } from "./types";

export function examKey(exam: Exam): string {
  return exam.slug || exam.code || String(exam.id);
}

export function resolveExam(value: string, exams: Exam[]): string {
  const match = exams.find(e => examKey(e) === value || String(e.id) === value || e.code === value);
  return match ? examKey(match) : value;
}

export function canOpenPaper(set: QuestionSet, profile: UserProfile): boolean {
  const sub = profile.subscription;
  return set.isFree || profile.role === "admin" || profile.purchasedSetIds?.includes(set.id) ||
    Boolean(sub && (sub.examType === set.examType || sub.examType === "all") &&
      Date.parse(sub.expiresAt) > Date.now()) ||
    Boolean(profile.activePackages?.some(pkg =>
      pkg.exams?.some((exam: Exam) => String(exam.id) === String(set.exam_id)) ||
      pkg.question_sets?.some((paper: QuestionSet) => String(paper.id) === set.id)
    ));
}
