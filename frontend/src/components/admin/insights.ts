import { useEffect, useState } from "react";
import { adminAuthHeaders } from "../../adminApi";

export function useInsights<T>(path: string | null, delay = 0) {
  const [state, setState] = useState<{path: string; data?: T; error?: string}>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/admin-insights" + path, {
          headers: adminAuthHeaders(), cache: "no-store", signal: controller.signal
        });
        if (!response.ok) throw new Error();
        const data: T = await response.json();
        if (!controller.signal.aborted) setState({ path, data });
      } catch {
        if (!controller.signal.aborted) setState({ path, error: "Could not load admin data." });
      }
    }, delay);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [path, revision, delay]);
  return { ...(path && state?.path === path ? state : {}), retry: () => { setState(undefined); setRevision(n => n + 1); } };
}

export function plainText(text: string) {
  const doc = new DOMParser().parseFromString(text, "text/html");
  return doc.body.textContent?.trim() || "Untitled question";
}

export const dateLabel = (date: string | null) => date ? new Date(date.replace(" ", "T")).toLocaleDateString("en-GB", {
  day: "numeric", month: "short", year: "numeric"
}) : "—";

export const money = (amount: string | number) => "Rs " + Number(amount).toLocaleString("en-IN", {maximumFractionDigits: 2});
