import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));

import SampleCallPage from "@/app/demo/call/page";
import OtherCallPage from "@/app/demo/stories/[id]/call/page";
import Faq from "@/app/faq/page";
import HowItWorks from "@/app/how-it-works/page";
import Privacy from "@/app/privacy/page";
import SetupCheck from "@/app/setup-check/page";
import { showPhone } from "@/features/call/phone-number";
import { groups } from "@/features/help/faq";
import { privacyParts } from "@/features/help/privacy";
import { partsFor, type Part } from "@/features/help/text";

import { naniNumber, phoneEnv, setPhone } from "./phone-settings";

const number = phoneEnv.SARVAM_PHONE_NUMBER;
const html = (element: ReactElement) => renderToStaticMarkup(element);
const callPage = () => html(createElement(SampleCallPage));
const words = (page: string) => page.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

const without = () => setPhone(Object.fromEntries(Object.keys(phoneEnv).map((name) => [name, ""])));
beforeEach(without);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("the number on the call page", () => {
  it("stands inside the choice for a button phone, large, to be read and to be tapped", () => {
    setPhone();
    const page = callPage();
    const inside = /<details[\s\S]*?<\/details>/.exec(page)?.[0] ?? "";
    expect(inside).toContain("Nani has a button phone");
    expect(words(inside)).toContain("No smartphone? Any phone works.");
    expect(words(inside)).toContain("Ring this number and play Nani. Asha, a computer helper, asks how the crow's story ends.");
    expect(words(inside)).toContain("Your phone company's normal price applies. Asha is Sarvam's voice helper, and Sarvam may keep a recording. For grown-ups, or a child with a grown-up.");
    expect([...inside.matchAll(/href="tel:([^"]+)"/g)].map((match) => match[1])).toEqual([number, number]);
    expect(inside).toContain(showPhone(number));
    expect(inside).toMatch(/aria-label="Call Asha"/);
    expect(page.replace(inside, "")).not.toContain("tel:");
    expect(words(inside)).not.toContain("This sample dials nobody.");
  });

  it.each(Object.keys(phoneEnv))("is gone without %s, and the page is the one without any phone", (name) => {
    const plain = callPage();
    setPhone({ [name]: "" });
    expect(callPage()).toBe(plain);
    expect(words(plain)).toContain("This sample dials nobody.");
    expect(plain).not.toMatch(/tel:|Any phone works/);
  });

  it("stays with the crow, because that is the story she asks about", async () => {
    setPhone();
    const { generateStaticParams } = await import("@/app/demo/stories/[id]/call/page").then((page) => page as { generateStaticParams?: () => unknown });
    const ids = ((await generateStaticParams?.()) ?? [{ id: "monkey" }]) as { id: string }[];
    expect(ids.length).toBeGreaterThan(0);
    for (const { id } of ids) expect(html(await OtherCallPage({ params: Promise.resolve({ id }) } as never)), id).not.toMatch(/tel:|Any phone works/);
  });
});

describe("the help pages", () => {
  const pages = { "/privacy": Privacy, "/faq": Faq, "/how-it-works": HowItWorks };
  const read = () => Object.values(pages).map((page) => html(createElement(page))).join("\n");

  it("speak of a phone number only where there is one", () => {
    const plain = read();
    expect(plain).not.toMatch(/Phone calls with Asha|Who is Asha|ring Asha|our phone number|id="asha"/i);
    setPhone();
    const full = read();
    expect([...full.matchAll(/<section id="asha"|<article id="asha"/g)]).toHaveLength(2);
    expect(words(full)).toContain("Phone calls with Asha");
    expect(full).not.toContain(number);
    expect(plain).toContain("Can Nani use a button phone?");
  });

  it("say what must hold", () => {
    const asha = JSON.stringify(partsFor(privacyParts, true).find((part) => part.id === "asha"));
    for (const said of ["computer helper and says so", "Sarvam handles the call", "it records the call", "scrambled code of the number", "about 30 days", "Say “stop” at any time", "Your phone company takes its normal price", "She rings nobody and connects nobody"]) expect(asha, said).toContain(said);
    expect(asha).not.toMatch(/\b(1|one|2|two) days?\b/);
    expect(JSON.stringify(privacyParts)).toContain("Real calls inside Nearhome, between two phones, are not recorded");
    const who = JSON.stringify(groups.flatMap((group) => partsFor(group.questions, true)).find((part) => part.id === "asha"));
    for (const said of ["She says that she is a computer", "never tells an ending", "She rings nobody and can't connect you with anybody"]) expect(who, said).toContain(said);
  });

  it("take out only what is marked", () => {
    const parts: Part[] = [{ id: "a", title: "A", blocks: ["x", { withPhone: "y" }, { list: ["z"] }] }, { id: "b", title: "B", blocks: ["w"], onlyWithPhone: true }];
    expect(partsFor(parts, false)).toEqual([{ id: "a", title: "A", blocks: ["x", { list: ["z"] }] }]);
    expect(partsFor(parts, true).map((part) => part.blocks)).toEqual([["x", "y", { list: ["z"] }], ["w"]]);
  });
});

describe("the setup check", () => {
  it("says done or optional, and never a value", async () => {
    vi.stubGlobal("fetch", async () => Response.json({}));
    const row = async () => {
      const page = html(await SetupCheck());
      for (const value of Object.values(phoneEnv).filter((one) => one.length > 5)) expect(page).not.toContain(value);
      return words(page.slice(page.indexOf("Asha on the phone"))).slice(0, 60);
    };
    expect(await row()).toMatch(/^Asha on the phone Optional /);
    setPhone({ NEARHOME_SECRET: "" });
    expect(await row()).toMatch(/^Asha on the phone Optional /);
    setPhone();
    expect(await row()).toMatch(/^Asha on the phone Done/);
  });
});

describe("the public files", () => {
  const root = process.cwd();
  function* files(folder: string): Generator<string> {
    for (const name of readdirSync(folder)) {
      const file = path.join(folder, name);
      if (statSync(file).isDirectory()) yield* files(file);
      else if (/\.(ts|tsx|md|mjs|json|sql|css)$/.test(name)) yield file;
    }
  }

  it("hold no Indian phone number outside the tests, but for the made-up one that a comment shows", () => {
    const found = [path.join(root, "README.md"), path.join(root, ".env.example"), ...["docs", "src", "scripts", "supabase/migrations"].flatMap((folder) => [...files(path.join(root, folder))])]
      .flatMap((file) => [...readFileSync(file, "utf8").matchAll(/\+91[\s-]?\d[\d\s-]{8,}\d/g)].filter((match) => match[0] !== naniNumber).map((match) => `${path.relative(root, file)}: ${match[0]}`));
    expect(found).toEqual([]);
  });

  it("name the phone's settings only on the server", () => {
    const client = [...files(path.join(root, "src"))].filter((file) => /^\s*["']use client["']/.test(readFileSync(file, "utf8")));
    expect(client.length).toBeGreaterThan(10);
    for (const file of client) expect(readFileSync(file, "utf8"), file).not.toMatch(/SARVAM_PHONE|sarvam\/phone"|lib\/gate/);
  });
});

describe("the guide for Sarvam's dashboard", () => {
  const guide = readFileSync(path.join(process.cwd(), "docs/PHONE-HELPER.md"), "utf8");

  it("knows the two tools and two modes that the code has, and starts busy", () => {
    expect([...new Set([...guide.matchAll(/\/api\/phone\/(\w+)/g)].map((match) => match[1]))].sort()).toEqual(readdirSync(path.join(process.cwd(), "src/app/api/phone")).sort());
    expect(guide).toContain("| `mode` | `busy` |");
    expect(guide).not.toMatch(/save_answer|connect_to|\bagree\b|\{child\}|\{teller\}/);
  });
});
