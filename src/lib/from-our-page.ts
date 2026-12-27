/**
 * True unless the browser says that another website sent this request, which would spend the
 * visitors' pot. New browsers say so in `sec-fetch-site`, older ones at least name the page's
 * `Origin`. A browser that sends neither is let through.
 */
export function fromOurPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  const own = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === own;
  } catch {
    return false;
  }
}
