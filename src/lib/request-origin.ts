/** Require an explicit, exact same-origin Origin header for cookie-authenticated mutations. */
export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;

  try {
    const parsed = new URL(origin);
    if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || parsed.origin !== origin) return false;
    return parsed.origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
