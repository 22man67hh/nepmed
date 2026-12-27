export interface SiteSettings {
  id?: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  favicon: string | null;
  description: string | null;
  whatsapp: string | null;
  under_maintenance: boolean | number;
  logo: string | null;
  updated_at?: string;
}

export function resolveSettingAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  return `/storage/${trimmed}`;
}

export function buildWhatsAppHref(whatsapp: string | null | undefined): string | null {
  if (!whatsapp) return null;
  const trimmed = whatsapp.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^\d]/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}

export async function fetchSiteSettings(signal?: AbortSignal): Promise<SiteSettings | null> {
  const response = await fetch("/api/settings", {
    signal,
    headers: { Accept: "application/json" }
  });
  if (!response.ok) return null;
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || !("name" in data)) return null;
  return data as SiteSettings;
}

export function applyDocumentBranding(settings: SiteSettings | null | undefined): void {
  if (!settings) return;

  if (settings.name?.trim()) {
    document.title = settings.name.trim();
  }

  const faviconUrl = resolveSettingAssetUrl(settings.favicon);
  if (faviconUrl) {
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = faviconUrl;
  }
}
