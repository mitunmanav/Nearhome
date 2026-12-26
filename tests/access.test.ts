import { describe, expect, it } from "vitest";

import { roleGate } from "@/features/family/access";

describe("guest and role doors", () => {
  const everyone = ["child", "parent", "grandparent"] as const;

  it("sends a logged-out visitor to the given sample or explanation, never /", () => {
    for (const guest of ["/demo/book", "/demo", "/demo/recipe", "/demo/grown-ups"]) {
      expect(roleGate({ signedIn: false, role: null }, [...everyone], guest)).toBe(guest);
      expect(roleGate({ signedIn: false, role: null }, [...everyone], guest)).not.toBe("/");
    }
  });

  it("sends a signed-in person with no family to /open, keeping the auth flow", () => {
    expect(roleGate({ signedIn: true, role: null }, [...everyone], "/demo/book")).toBe("/open");
  });

  it("opens the screen for the right role and keeps everyone else on their own", () => {
    expect(roleGate({ signedIn: true, role: "parent" }, ["parent"], "/demo")).toBeNull();
    expect(roleGate({ signedIn: true, role: "grandparent" }, ["child", "parent"], "/demo/book")).toBe("/open");
    expect(roleGate({ signedIn: true, role: "parent" }, ["grandparent"], "/demo/grown-ups", "/demo/grown-ups")).toBe("/demo/grown-ups");
  });
});
