/** The database's origin, or null when it is missing or not an http address. */
function originOf(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** The page's content policy. The database is added only when its address is set. */
export function contentSecurityPolicy(
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
  development: boolean = process.env.NODE_ENV !== "production",
): string {
  const database = originOf(supabaseUrl);
  const files = database ? ` ${database}` : "";
  // A local http address uses ws for its realtime connection; https uses wss.
  const connect = database ? ` ${database} ${database.replace(/^http/, "ws")}` : "";
  // The practice call's package loads its sound processors from blob: addresses, and from data: where a browser refuses those.
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""} blob: data:`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${files}`,
    `media-src 'self' data: blob:${files}`,
    "font-src 'self' data:",
    `connect-src 'self' blob: data:${connect} https://*.sarvam.ai wss://*.sarvam.ai`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}
