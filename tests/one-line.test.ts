import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, updated } = vi.hoisted(() => ({ rpc: vi.fn(), updated: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({ redirect: () => undefined, RedirectType: {} }));
vi.mock("@/features/family/queries", () => ({ myFamily: async () => ({ me: { family_id: "f" } }) }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    rpc,
    from: () => ({ update: (row: Record<string, unknown>) => (updated.push(row), { eq: () => ({ select: async () => ({ data: [{ id: "x" }], error: null }) }) }) }),
  }),
}));

import { addPerson, changePerson, createFamily, renameFamily } from "@/features/family/actions";
import { renameStory } from "@/features/story/actions";
import { tidyLine } from "@/lib/one-line";

const id = "11111111-1111-4111-8111-111111111111";
const form = (change: Record<string, string>) => {
  const data = new FormData();
  Object.entries({ parent: "Anu", child: "Meera", elder: "Lakshmi", calledAs: "Nani", language: "hi-IN", ...change }).forEach(([key, value]) => data.set(key, value));
  return data;
};

beforeEach(() => {
  updated.length = 0;
  rpc.mockReset().mockResolvedValue({ error: null });
});

describe("a name or a title", () => {
  it.each(["Meera", "José Álvarez", "D'Souza", "O’Neill", "A. P. J.", "மீரா பாட்டி", "नानी जी", "آپا", "क्‍ष", "👵🏽", "👨‍👩‍👧", "Nani 2"])("stays as it was typed: %s", (name) => {
    expect(tidyLine(name)).toBe(name);
  });

  it("is one line, and turns nothing around it", () => {
    expect(tidyLine("  Meera\r\n\tand\u2028Kabir ")).toBe("Meera and Kabir");
    expect(tidyLine("\u202eMeera\u202c")).toBe("Meera");
    expect(tidyLine("\u2067Meera\u2069\u200b")).toBe("Meera");
  });

  it.each(["\u200b", "\u200d", "\u202e", " \n ", "\ufeff"])("needs something to see (%j)", async (nothing) => {
    expect(await createFamily("", form({ child: nothing }))).toBe("Fill in every name and pick a language.");
    expect(await addPerson({ role: "child", name: nothing })).toBe("Fill in every field.");
    expect(await changePerson(id, { name: nothing })).toBe("Fill in every field.");
    expect(await renameFamily(nothing)).toBe("Give the family a name.");
    expect(await renameStory(id, nothing)).toBe("Give the story a name.");
    expect(rpc).not.toHaveBeenCalled();
    expect(updated).toEqual([]);
  });

  it("is saved as the tidy line", async () => {
    await createFamily("", form({ child: "Meera\u202e", elder: "Lakshmi\nDevi" }));
    expect(rpc).toHaveBeenCalledWith("create_family", expect.objectContaining({ child_name: "Meera", elder_name: "Lakshmi Devi", family_name: "Meera's family" }));
    await renameStory(id, "The \u202ecrow");
    expect(updated).toEqual([{ title: "The crow" }]);
  });
});
