import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { contentSecurityPolicy } from "@/lib/csp";
import nextConfig from "../next.config";

const directives = (policy: string) => new Map(policy.split("; ").map((part) => { const [name, ...rest] = part.split(" "); return [name, rest.join(" ")]; }));

describe("the page's content policy", () => {
  it("names a live database address with https and wss", () => {
    const policy = contentSecurityPolicy("https://abcdefgh.supabase.co", false);
    const map = directives(policy);
    expect(policy).not.toContain("'unsafe-eval'");
    expect(map.get("default-src")).toBe("'self'");
    expect(map.get("script-src")).toBe("'self' 'unsafe-inline' blob:");
    expect(map.get("style-src")).toBe("'self' 'unsafe-inline'");
    expect(map.get("img-src")).toBe("'self' data: blob: https://abcdefgh.supabase.co");
    expect(map.get("media-src")).toBe("'self' data: blob: https://abcdefgh.supabase.co");
    expect(map.get("font-src")).toBe("'self' data:");
    expect(map.get("connect-src")).toBe("'self' blob: data: https://abcdefgh.supabase.co wss://abcdefgh.supabase.co https://*.sarvam.ai wss://*.sarvam.ai");
    expect(map.get("worker-src")).toBe("'self' blob:");
    expect(map.get("frame-ancestors")).toBe("'none'");
    expect(map.get("base-uri")).toBe("'self'");
    expect(map.get("form-action")).toBe("'self'");
    expect(map.get("object-src")).toBe("'none'");
  });

  it("uses ws for a local http database address", () => {
    const policy = contentSecurityPolicy("http://127.0.0.1:54321", false);
    expect(policy).toContain("img-src 'self' data: blob: http://127.0.0.1:54321");
    expect(policy).toContain("connect-src 'self' blob: data: http://127.0.0.1:54321 ws://127.0.0.1:54321 ");
    expect(policy).not.toContain("wss://127.0.0.1");
    expect(policy).not.toContain("https://127.0.0.1");
  });

  it("leaves the database out when its address is not set", () => {
    for (const raw of [undefined, "", "not an address", "ftp://example.com"]) {
      const policy = contentSecurityPolicy(raw, false);
      expect(policy).toContain("img-src 'self' data: blob:;");
      expect(policy).toContain("media-src 'self' data: blob:;");
      expect(policy).toContain("connect-src 'self' blob: data: https://*.sarvam.ai wss://*.sarvam.ai;");
      expect(policy).not.toContain("undefined");
    }
  });

  it("allows eval only in development", () => {
    expect(contentSecurityPolicy("https://a.supabase.co", false)).not.toContain("'unsafe-eval'");
    expect(contentSecurityPolicy("https://a.supabase.co", true)).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:");
  });

  it("lets scripts come from blob addresses, because the practice call's package asks for one before anything else", () => {
    const code = readFileSync("node_modules/@sarvam/voice-agents-sdk/dist/interfaces/browser.js", "utf8");
    const modules = [...code.matchAll(/addModule\((\w+)\)/g)].map((match) => match[1]);
    expect(modules).toEqual(["blobUrl", "dataUrl"]);
    expect(directives(contentSecurityPolicy(undefined, false)).get("script-src")).not.toContain("data:");
  });

  it("is set for every page, with the other security headers and no store for the API", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((rule) => rule.source === "/:path*");
    const headers = new Map(all?.headers.map((header) => [header.key, header.value]));
    expect(headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(headers.get("Permissions-Policy")).toBe("microphone=(self), camera=(self), geolocation=(), payment=(), usb=()");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("same-origin");
    expect(headers.has("Strict-Transport-Security")).toBe(false);
    const api = rules.find((rule) => rule.source === "/api/:path*");
    expect(api?.headers).toEqual([{ key: "Cache-Control", value: "no-store" }]);
  });

  it("caches sample voices and pictures for a day, and keeps the other cache rules", async () => {
    const rules = await nextConfig.headers!();
    expect(rules.find((rule) => rule.source === "/nearhome/:path*")?.headers).toEqual([
      { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" },
    ]);
    expect(rules.find((rule) => rule.source === "/sample/:path*")?.headers).toEqual([
      { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
    ]);
    expect(rules.find((rule) => rule.source === "/:path*")?.headers.some((header) => header.key === "Cache-Control")).toBe(false);
  });
});
