import "server-only";

import generatedContent from "./generated-content.json";

export type SourceLink = {
  label: string;
  href: string;
};

export type CaseStudy = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  templateLinks?: string[];
  markdown: string;
  cover?: string;
  imageAlt?: string;
  level?: string;
  surface?: string;
  duration?: string;
  checkedAt?: string;
  number?: string;
};

export type CommunityUpdate = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  displayDate: string;
  topics: string[];
  markdown: string;
};

export type TutorialDocument = {
  slug: string;
  title: string;
  description: string;
  level?: string;
  duration?: string;
  checkedAt?: string;
  markdown: string;
};

export type StartArticle = {
  slug: string;
  number: string;
  title: string;
  description: string;
  checkedAt?: string;
  markdown: string;
  track: "基础入门" | "开发者入门";
};

export type ThemeDocument = {
  slug: string;
  title: string;
  description: string;
  checkedAt?: string;
  markdown: string;
};

export type AssistantKnowledge = {
  slug: string;
  title: string;
  terms: string[];
  answer: string;
  sources: SourceLink[];
};

export type IndustryInsight = {
  slug: string;
  title: string;
  description: string;
  html: string;
};

type GeneratedContent = {
  practicePrompts: Record<string, string>;
  cases: CaseStudy[];
  updates: CommunityUpdate[];
  tutorials: TutorialDocument[];
  startArticles: StartArticle[];
  themes: ThemeDocument[];
  knowledge: AssistantKnowledge[];
  industryInsights: IndustryInsight[];
};

const content = generatedContent as unknown as GeneratedContent;

export const practicePrompts = content.practicePrompts;
export const cases = content.cases;
export const updates = content.updates;
export const tutorials = content.tutorials;
export const startArticles = content.startArticles;
export const themes = content.themes;
export const knowledge = content.knowledge;
export const industryInsights = content.industryInsights;

export function getCase(slug: string) {
  return cases.find((item) => item.slug === slug);
}

export function getUpdate(slug: string) {
  return updates.find((item) => item.slug === slug);
}

export function getTutorial(slug: string) {
  return tutorials.find((item) => item.slug === slug);
}

export function getStartArticle(slug: string) {
  return startArticles.find((item) => item.slug === slug);
}

export function getTheme(slug: string) {
  return themes.find((item) => item.slug === slug);
}

export function getIndustryInsight(slug: string) {
  let normalizedSlug = slug;
  try {
    normalizedSlug = decodeURIComponent(slug);
  } catch {
    // Keep the original value so malformed route input simply returns no match.
  }
  return industryInsights.find((item) => item.slug === normalizedSlug);
}
