import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261227140000_guard.sql"), "utf8");

describe("the guard migration", () => {
  it("names the pause constraint instead of an ambiguous column", () => {
    expect(sql).not.toMatch(/on conflict\s*\(visitor\)\s*do update/i);
    expect(sql.match(/on conflict on constraint pauses_pkey do update/gi)).toHaveLength(2);
  });

  it("keeps the parameters the site sends, and gives the variables v_ names", () => {
    expect(sql).toContain("create function private.reserve_visit(product text, visitor text, gate text) returns text");
    const start = sql.indexOf("create function private.reserve_visit");
    const end = sql.indexOf("create function public.reserve_visit");
    const body = sql.slice(start, end);
    const block = body.match(/declare([\s\S]*?)begin/)?.[1] ?? "";
    const names = block
      .split("\n")
      .map((line) => line.trim().match(/^([a-z_][a-z0-9_]*)\s/)?.[1])
      .filter((name): name is string => Boolean(name));
    expect(names.length).toBeGreaterThan(5);
    expect(names.every((name) => name.startsWith("v_"))).toBe(true);
    for (const column of ["visitor", "product", "times", "until", "usage_id", "cost", "amount"]) expect(names).not.toContain(column);
  });
});
