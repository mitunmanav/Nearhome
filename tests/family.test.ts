import { describe, expect, it } from "vitest";

import { childrenFor, joinNames, linkMessage, plainName } from "@/features/family/names";
import { emptyFolder, filesIn, type Folder } from "@/features/story/folder";
import type { MemberRole } from "@/lib/supabase/types";

const person = (id: string, role: MemberRole, display_name: string, language = "en-IN") => ({ id, role, display_name, language });
const parent = person("1", "parent", "Asha");
const meera = person("2", "child", "Meera");
const kabir = person("3", "child", "Kabir");
const nani = person("4", "grandparent", "Kamala", "hi-IN");

describe("a family with several children", () => {
  it("names all of them, and on a child's phone only that child", () => {
    const people = [parent, meera, nani, kabir];
    expect(childrenFor(parent, people)).toEqual({ childName: "Meera and Kabir", several: true });
    expect(childrenFor(kabir, people)).toEqual({ childName: "Kabir", several: false });
    expect(childrenFor(parent, [parent, meera, nani])).toEqual({ childName: "Meera", several: false });
  });

  it("joins the names in the grandparent's language", () => {
    expect(childrenFor(nani, [parent, meera, kabir, nani]).childName).toBe("Meera और Kabir");
    expect(joinNames(["A", "B", "C"], "en", "or")).toBe("A, B, or C");
  });

  it("writes a message that fits one child or two", () => {
    expect(linkMessage(nani, "Meera", false)).toContain("Meera wants");
    expect(linkMessage(nani, "Meera and Kabir", true)).toContain("Meera and Kabir want to");
    expect(linkMessage(kabir, "Meera and Kabir", true)).toBe("Kabir's story room:");
  });
});

it("takes a family's name as a phone types it", () => {
  expect(plainName(" meera’s Family ")).toBe(plainName("Meera's family"));
  expect(plainName("Meera's famil")).not.toBe(plainName("Meera's family"));
});

/** A bucket that lists like Supabase: one level, some at a time, folders without an id. */
function bucket(paths: string[], stuck: string[] = []) {
  const files = new Set(paths);
  const folder: Folder = {
    async list(path, { limit, offset }) {
      const names = new Map<string, string | null>();
      for (const file of files) {
        if (!file.startsWith(`${path}/`)) continue;
        const [name, ...rest] = file.slice(path.length + 1).split("/");
        names.set(name, rest.length ? null : file);
      }
      return { data: [...names].sort().slice(offset, offset + limit).map(([name, id]) => ({ name, id })), error: null };
    },
    async remove(some) {
      expect(some.length).toBeLessThanOrEqual(100);
      for (const path of some) if (!stuck.includes(path)) files.delete(path);
      return { error: null };
    },
  };
  return { folder, files };
}

describe("emptying a folder", () => {
  const many = Array.from({ length: 250 }, (_, i) => `fam/stories/a/drawing-${i}.webp`);

  it("walks into folders and past the first hundred, and touches no other family", async () => {
    const { folder, files } = bucket([...many, "fam/stories/b/recording.webm", "fam/note.txt", "family2/stories/c/recording.webm"]);
    expect(await filesIn(folder, "fam")).toHaveLength(252);
    expect(await emptyFolder(folder, "fam")).toBe(true);
    expect([...files]).toEqual(["family2/stories/c/recording.webm"]);
  });

  it("says no if a file stays, although Supabase reports no error", async () => {
    const { folder, files } = bucket(many, [many[7]]);
    expect(await emptyFolder(folder, "fam")).toBe(false);
    expect([...files]).toEqual([many[7]]);
  });

  it("stops at an error, and goes on from there the next time", async () => {
    const { folder, files } = bucket(many);
    let calls = 0;
    const weak: Folder = { ...folder, remove: async (some) => (++calls === 2 ? { error: new Error("no signal") } : folder.remove(some)) };
    await expect(emptyFolder(weak, "fam")).rejects.toThrow("no signal");
    expect(files.size).toBe(150);
    expect(await emptyFolder(weak, "fam")).toBe(true);
  });

  it("is happy with a folder that is empty already", async () => {
    expect(await emptyFolder(bucket([]).folder, "fam")).toBe(true);
  });
});
