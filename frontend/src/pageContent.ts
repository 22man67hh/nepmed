export type PageValue = string | number | boolean | null | PageObject | PageValue[];
export interface PageObject {
  [key: string]: PageValue;
}

export interface PageRecord {
  id: number;
  title: string;
  slug: string;
  content?: unknown;
}

export function readPageContent(content: unknown): PageObject | PageValue[] {
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      return {};
    }
  }

  return content && typeof content === "object" ? content as PageObject | PageValue[] : {};
}

export function pageObject(value: unknown): PageObject {
  const content = readPageContent(value);
  return Array.isArray(content) ? {} : content;
}

export async function fetchPages(signal?: AbortSignal): Promise<PageRecord[]> {
  const response = await fetch("/api/pages", { headers: { Accept: "application/json" }, signal });
  if (!response.ok) throw new Error(`Could not load pages (HTTP ${response.status}).`);
  const data = await response.json();
  const pages = Array.isArray(data) ? data : data?.data ?? data?.pages;
  if (!Array.isArray(pages)) throw new Error("The pages API returned an unexpected response.");
  return pages;
}
