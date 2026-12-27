import { describe, expect, it } from "vitest";

import { roleGate } from "@/features/family/access";

describe("guest and role doors", () => {
  const everyone = ["child", "parent", "grandparent"] as const;

  it("sends a logged-out visitor to the given sample screen or the front page, never to a sign-in", () => {
    for (const guest of ["/demo/book", "/", "/demo/recipe", "/demo/grown-ups"]) {
      expect(roleGate({ signedIn: false, role: null }, [...everyone], guest)).toBe(guest);
      expect(roleGate({ signedIn: false, role: null }, [...everyone], guest)).not.toMatch(/^\/(open|start|password|confirm)/);
    }
  });

  it("sends a signed-in person with no family to /open, keeping the auth flow", () => {
    expect(roleGate({ signedIn: true, role: null }, [...everyone], "/demo/book")).toBe("/open");
  });

  it("opens the screen for the right role and keeps everyone else on their own", () => {
    expect(roleGate({ signedIn: true, role: "parent" }, ["parent"], "/")).toBeNull();
    expect(roleGate({ signedIn: true, role: "grandparent" }, ["child", "parent"], "/demo/book")).toBe("/open");
    expect(roleGate({ signedIn: true, role: "parent" }, ["grandparent"], "/demo/grown-ups", "/demo/grown-ups")).toBe("/demo/grown-ups");
  });
});
