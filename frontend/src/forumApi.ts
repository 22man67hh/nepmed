export interface ForumCategory {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order: number;
}

export async function forumApi<T>(path: string, body?: object, signal?: AbortSignal, method: "GET" | "POST" | "PUT" | "DELETE" = body ? "POST" : "GET"): Promise<T> {
  const token = localStorage.getItem("nepmed_auth_token");
  if (!token) throw new Error("Please sign in again to use the forum.");
  const response = await fetch("/api/" + path, {
    signal,
    method,
    headers: { Accept: "application/json", Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204 && method === "DELETE") return undefined;
  const data = await response.json().catch(() => null);
  if (response.status === 401) throw new Error("Your session expired. Please sign in again.");
  if (!response.ok || !data) {
    const errors = Object.values(data?.errors ?? {}).flat().join(" ");
    throw new Error(errors || (response.status < 500 && data?.message) || "Could not reach the forum. Please retry.");
  }
  return data;
}
