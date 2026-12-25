import type { PageBlock } from "@/lib/sarvam/document";

/** One line of the paper. `sure` is false if it was hard to read. */
export type Line = { text: string; sure: boolean };

/** Below this, a line becomes a question for the family. A guess of ours: Sarvam names no value for handwriting. */
export const sureFrom = 0.85;

/** For these, Document AI writes what a picture shows. Those are its words, not the family's. */
const pictures = new Set(["image", "photograph", "chart", "diagram", "advertisement", "figure", "signature", "logo", "stamp"]);

const named: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** Takes away marks that only say how the text is laid out. Every word and number stays as it is. */
function toLines(text: string) {
  return text
    .replace(/<br\s*\/?>|<\/(?:tr|li|p|h\d|div)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (mark) => named[mark])
    .split("\n")
    .map((line) => line.replace(/^\s*(?:#{1,6}|[-*•])\s+/, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** The lines on the paper, in order. */
export const readLines = (blocks: PageBlock[]): Line[] =>
  blocks
    .filter((block) => !pictures.has(block.kind.toLowerCase()))
    .flatMap((block) => toLines(block.text).map((text) => ({ text, sure: block.confidence !== null && block.confidence >= sureFrom })));
