import { pageObject, type PageObject } from "./pageContent";

export const landingTextGroups = {
  "Hero": [
    "heroEyebrow",
    "heroTitle",
    "heroHighlight",
    "heroDescription",
    "heroPrimaryButton",
    "heroSecondaryButton",
    "freeTrialLabel",
    "officialQuestionsLabel",
    "noCardLabel",
    "studyStreakLabel",
    "passRateBadge",
  ],
  "Exam simulator": [
    "demoExam",
    "demoTopic",
    "demoProgress",
    "demoQuestion",
    "demoOptionA",
    "demoOptionB",
    "demoOptionC",
    "demoOptionD",
    "demoExplanation",
    "demoYield",
    "demoBlueprint",
    "demoInstructions",
    "demoModeLabel",
  ],
  "Platform statistics": [
    "questionCount",
    "studentCount",
    "passRate",
    "reviewRating",
    "blueprintsLabel",
    "questionCountLabel",
    "studentCountLabel",
    "passRateLabel",
  ],
  "Homepage sections": [
    "examSectionTitle",
    "examSectionDescription",
    "questionBankTitle",
    "questionBankDescription",
    "reviewSectionTitle",
    "reviewSectionDescription",
    "teamSectionTitle",
    "teamSectionDescription",
    "faqSectionTitle",
    "faqSectionDescription",
  ],
  "Signup and footer": [
    "signupTitle",
    "signupDescription",
    "signupButton",
    "loginButton",
    "footerDescription",
    "footerExamsTitle",
    "footerPortalTitle",
    "footerLoginButton",
    "copyrightNotice",
  ],
  "Navigation": [
    "brandName",
    "navFeatures",
    "navExams",
    "navQuestionBanks",
    "navPricing",
    "navReferral",
    "navAbout",
    "headerLoginButton",
    "headerSignupButton",
  ],
  "Exams and question banks": [
    "examsTitle",
    "examsDescription",
    "banksTitle",
    "banksDescription",
    "examCardButton",
    "examSyllabusTitle",
    "examPracticeDescription",
    "examEmptyTitle",
    "examEmptyDescription",
    "allQuestionSetsButton",
    "examTryFreeButton",
    "examUnlockButton",
  ],
  "Features": [
    "featuresTitle",
    "featuresSubtitle",
    "featuresButton",
  ],
  "Pricing": [
    "pricingTitle",
    "pricingDescription",
    "pricingMostPopular",
    "pricingFreeButton",
    "pricingSubscribeButton",
  ],
  "Referral": [
    "referralEyebrow",
    "referralRulesTitle",
    "referralInviteTitle",
    "referralInviteDescription",
    "referralAccountButton",
    "referralRewardsTitle",
    "referralRewardsDescription",
    "referralJoinButton",
    "referralTitle",
    "referralDescription",
    "referralInvite",
    "referralSignupPoints",
    "referralUpgradePoints",
    "referralFriendPoints",
    "referralRules",
    "referralCreatorPointsLabel",
  ],
  "About and contact": [
    "leadershipTitle",
    "leadershipDescription",
    "editorsTitle",
    "editorsDescription",
    "advisorsTitle",
    "advisorsDescription",
    "contactTitle",
    "contactDescription",
    "contactEmail",
    "contactPhone",
    "contactLocation",
    "aboutTitle",
    "aboutDescription",
    "aboutBlueprintTitle",
    "aboutBlueprintDescription",
    "aboutFacultyTitle",
    "aboutFacultyDescription",
    "aboutLearningTitle",
    "aboutLearningDescription",
  ],
  "Policies": [
    "termsLink",
    "termsTitle",
    "termsButton",
    "termsUpdated",
    "termsBody",
    "privacyLink",
    "privacyTitle",
    "privacyButton",
    "privacyUpdated",
    "privacyBody",
  ],
} as const;

type LandingTextGroups = typeof landingTextGroups;
export type LandingTextKey = LandingTextGroups[keyof LandingTextGroups][number];
const textKeys = Object.values(landingTextGroups).flat();

export const landingOptionKeys = ["demoOptionA", "demoOptionB", "demoOptionC", "demoOptionD"] as const;
export const landingLists = {
  featuresList: { label: "Feature cards", itemLabel: "Feature", fields: ["title", "desc", "iconName", "badge"] },
  referralSteps: { label: "Referral steps", itemLabel: "Step", fields: ["title", "desc"] },
  referralRewards: { label: "Referral rewards", itemLabel: "Reward", fields: ["title", "days", "cost", "badge"] }
} as const;
export const landingEditorKeys = [...textKeys, ...Object.keys(landingLists), "demoCorrectOption", "testimonials", "faqs", "hero", "navbarItems"];

function text(value: unknown): string | undefined {
  if (value === null) return "";
  return typeof value === "string" ? value : undefined;
}

function readRows(value: unknown, prefix: string): (PageObject & { id: string })[] {
  return Array.isArray(value) ? value.map((item, index) => {
    const row = pageObject(item);
    return { ...row, id: text(row.id) || `${prefix}-${index}` };
  }) : [];
}

function readList<Field extends string>(value: unknown, prefix: string, fields: readonly Field[]) {
  return readRows(value, prefix).map(row => ({
    ...row,
    ...Object.fromEntries(fields.map(field => {
      const value = row[field] ?? (field === "desc" ? row.description : field === "iconName" ? row.icon : undefined);
      return [field, typeof value === "number" ? String(value) : text(value) ?? ""];
    })) as Record<Field, string>
  }));
}

export function readLandingContent(content: PageObject) {
  const hero = pageObject(content.hero);
  const settings = Object.fromEntries(
    textKeys.map(key => [key, text(content[key]) ?? (typeof content[key] === "number" ? String(content[key]) : "")])
  ) as Record<LandingTextKey, string>;

  // Versions of Page Settings before the named fields stored the hero as an object.
  settings.heroTitle = (text(content.heroTitle) ?? text(hero.title) ?? "").replace(/<\/?[a-z][^>]*>/gi, "");
  settings.heroDescription = text(content.heroDescription) ?? text(hero.subtitle) ?? "";

  const testimonials = readRows(content.testimonials, "review").map(row => ({
    ...row,
    name: text(row.name) ?? "",
    roleOrExam: text(row.roleOrExam) ?? "",
    review: text(row.review) ?? "",
    rating: typeof row.rating === "number" && Number.isFinite(row.rating)
      ? Math.min(5, Math.max(1, Math.round(row.rating)))
      : 5
  }));
  const faqs = readRows(content.faqs, "faq").map(row => ({
    ...row,
    question: text(row.question) ?? "",
    answer: text(row.answer) ?? ""
  }));

  const answer = content.demoCorrectOption;
  const demoCorrectOption = typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer < landingOptionKeys.length
    ? answer
    : 0;

  return {
    ...settings,
    demoCorrectOption,
    testimonials,
    faqs,
    featuresList: readList(content.featuresList, "feature", landingLists.featuresList.fields),
    referralSteps: readList(content.referralSteps, "step", landingLists.referralSteps.fields),
    referralRewards: readList(content.referralRewards, "reward", landingLists.referralRewards.fields)
  };
}

const landingTabs = [
  ["features", "navFeatures"],
  ["exams", "navExams"],
  ["question_banks", "navQuestionBanks"],
  ["pricing", "navPricing"],
  ["refer", "navReferral"],
  ["about", "navAbout"]
] as const;

export type LandingNavTab = typeof landingTabs[number][0];

export function isLandingNavTab(id: string): id is LandingNavTab {
  return landingTabs.some(([tab]) => tab === id);
}

export function defaultLandingNavigation(content: ReturnType<typeof readLandingContent>) {
  return landingTabs.map(([id, labelKey], index) => ({
    id,
    label: content[labelKey],
    route: `/${id}`,
    enabled: true,
    order: index + 1
  }));
}
