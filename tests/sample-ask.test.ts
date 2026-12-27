import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/voice/[language]/route";
import Sample from "@/app/demo/page";
import { Ask, type AskProps } from "@/features/ask/ask";
import { writtenQuestion } from "@/features/ask/question";
import { usePretendAsk } from "@/features/sample/use-pretend-ask";

const { questionVoice } = vi.hoisted(() => ({ questionVoice: vi.fn() }));
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ push: () => undefined }) }));
vi.mock("@/features/ask/voice", () => ({ questionVoice }));

describe("the spoken question without a session", () => {
  it("answers anyone for a known language, and refuses an unknown one", async () => {
    questionVoice.mockReset().mockResolvedValue(Buffer.from("sound"));
    const call = (language: string) =>
      GET(new Request(`https://x.test/api/voice/${language}`), { params: Promise.resolve({ language }) });
    const response = await call("hi-IN");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/mpeg");
    expect(await response.text()).toBe("sound");
    expect(questionVoice).toHaveBeenCalledWith("hi-IN");
    questionVoice.mockClear();
    expect((await call("xx-IN")).status).toBe(404);
    expect(questionVoice).not.toHaveBeenCalled();
  });
});

const base: AskProps = { asked: "waiting", nudge: "", send: async () => true, call: "/demo/call" };

describe("asking in the sample", () => {
  it("shows the sentence in its own script and says Sarvam speaks it", () => {
    const words = writtenQuestion("hi-IN");
    const html = renderToStaticMarkup(createElement(Ask, { ...base, teller: "Nani", pretend: true, aloud: { language: "hi-IN" } }));
    expect(html).toContain(words.text);
    expect(html).toContain('lang="hi"');
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("Nani hears this, spoken by Sarvam.");
    expect(html).toContain("Hear it again");
  });

  it("keeps the words and drops the button in a language Bulbul doesn't speak", () => {
    const html = renderToStaticMarkup(createElement(Ask, { ...base, teller: "Nani", pretend: true, aloud: { language: "ur-IN" } }));
    expect(html).toContain(writtenQuestion("ur-IN").text);
    expect(html).toContain("Nani gets this question.");
    expect(html).not.toContain("Hear it again");
    expect(html).not.toContain("spoken by Sarvam");
  });

  it("leaves the real ask as it was", () => {
    const html = renderToStaticMarkup(createElement(Ask, { ...base, teller: "Nani" }));
    expect(html).toContain("Your question is waiting for Nani.");
    expect(html).not.toContain(writtenQuestion("hi-IN").text);
    expect(html).not.toContain("Hear it again");
    expect(html).not.toContain("Nani gets this question.");
  });

  it("invites the visitor to start a family at the end of the sample", () => {
    const html = renderToStaticMarkup(createElement(Sample));
    expect(html).toContain("Make a family of your own.");
    expect(html).toContain("No email and no password. Say the names, send Nani a link, and record on this phone.");
    expect(html).toContain('href="/start"');
  });

  it("gives the pretend ask the story's language and call address", () => {
    let ask: AskProps | null = null;
    function Capture() {
      ask = usePretendAsk("ta-IN", "/demo/stories/monkey/call");
      return null;
    }
    renderToStaticMarkup(createElement(Capture));
    expect(ask).toMatchObject({ pretend: true, aloud: { language: "ta-IN" }, call: "/demo/stories/monkey/call" });
  });
});
