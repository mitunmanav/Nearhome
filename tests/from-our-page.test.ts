import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ rpc }) }));
vi.mock("@/lib/env", () => ({ supabaseIsSet: true }));

import { POST as recipe } from "@/app/api/try/recipe/route";
import { GET as practice } from "@/app/api/try/practice/orgs/[org]/workspaces/[workspace]/apps/[app]/url/route";
import { POST as questions } from "@/app/api/try/questions/route";
import { POST as story } from "@/app/api/try/route";
import { POST as voice } from "@/app/api/try/voice/route";
import { fromOurPage } from "@/lib/from-our-page";

const ask = (headers: Record<string, string>) => fromOurPage(new Request("https://nearhome.test/api/try", { headers }));

describe("a request to a paid visitor route", () => {
  it("comes from our page when the browser says so, or says nothing", () => {
    expect(ask({})).toBe(true);
    expect(ask({ "sec-fetch-site": "same-origin", origin: "https://nearhome.test" })).toBe(true);
    expect(ask({ origin: "https://nearhome.test" })).toBe(true);
    expect(ask({ origin: "http://127.0.0.1:4321", host: "127.0.0.1:4321" })).toBe(true);
    expect(ask({ origin: "https://nearhome.test", host: "inside:3000", "x-forwarded-host": "nearhome.test" })).toBe(true);
  });

  it("doesn't when either header names another website", () => {
    expect(ask({ "sec-fetch-site": "cross-site" })).toBe(false);
    expect(ask({ "sec-fetch-site": "same-site" })).toBe(false);
    for (const origin of ["https://other.test", "https://nearhome.test.other.test", "null", ""]) expect(ask({ origin }), origin).toBe(false);
  });

  it("is refused on every such route by its origin alone, before anything is noted", async () => {
    for (const [route, method] of [[story, "POST"], [recipe, "POST"], [questions, "POST"], [voice, "POST"], [practice, "GET"]] as const) {
      const response = await route(new Request("https://nearhome.test/api/try", { method, headers: { origin: "https://other.test" } }));
      expect([response.status, await response.json()]).toEqual([400, { ok: false, problem: "refused" }]);
    }
    expect(rpc).not.toHaveBeenCalled();
  });
});
