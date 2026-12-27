/**
 * Builds request headers for protected admin API endpoints,
 * attaching the Sanctum Bearer token without overriding FormData Content-Type.
 */
export function adminAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  const token = localStorage.getItem("nepmed_auth_token");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}
