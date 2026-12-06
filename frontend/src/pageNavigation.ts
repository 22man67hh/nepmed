import type { PageObject } from "./pageContent";

export type PageNavigationItem = PageObject & {
  id: string;
  label: string;
  route: string;
  enabled: boolean;
  order: number;
};

export function isExternalPageRoute(route: string) {
  return /^https?:\/\//i.test(route);
}

export function normalizePageRoute(route: string) {
  const trimmed = route.trim();
  if (!trimmed || isExternalPageRoute(trimmed)) return trimmed;
  return "/" + trimmed.replace(/^\/+/, "");
}

export function readPageNavigation(raw: unknown): PageNavigationItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item, index) => {
    if (!item || typeof item !== "object" || item.id === "admin") return [];
    const id = String(item.id || `nav-${index + 1}`);
    return [{
      id,
      label: typeof item.label === "string" ? item.label : id,
      route: typeof item.route === "string" ? item.route : `/${id}`,
      enabled: item.enabled !== false,
      order: typeof item.order === "number" && Number.isFinite(item.order) ? item.order : index + 1
    }];
  });
}
