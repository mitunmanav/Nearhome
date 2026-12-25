import { describe, expect, it } from "vitest";

import { drawingsFor, type BookDrawing } from "@/features/book/book-story";
import { callAddress, callProps } from "@/features/call/call-props";
import { drawingPath } from "@/features/draw/address";
import { endingsOf } from "@/features/draw/endings";
import { fit, hasInk, kindOf } from "@/features/draw/picture";
import { addPoint, eraser, isBlank, onSheet, paint, paintNewest, tallSheet, white, type Pen, type Stroke } from "@/features/draw/strokes";
import { elderText } from "@/features/story/elder-text";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Writes down what is painted. */
function pretendPen() {
  const did: string[] = [];
  const note = (name: string) => (...at: number[]) => void did.push(`${name} ${at.join(" ")}`);
  const pen = { fill: note("fill"), stroke: note("stroke"), beginPath: () => undefined, moveTo: note("move"), lineTo: note("line"), quadraticCurveTo: note("curve"), arc: note("arc"), fillRect: note("rect") };
  return { did, pen: pen as unknown as Pen };
}

describe("where a picture lives", () => {
  it("has the form that the database asks for", () => {
    expect(drawingPath(id(1), id(2), id(3), "webp")).toBe(`${id(1)}/stories/${id(2)}/drawing-${id(3)}.webp`);
  });

  it("goes by the file that the browser really made", () => {
    expect([kindOf("image/webp"), kindOf("image/jpeg"), kindOf("image/png"), kindOf("")]).toEqual(["webp", "jpg", null, null]);
  });
});

describe("the size of a photo", () => {
  it("makes the longest side 1600, whichever way it was held", () => {
    expect(fit(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fit(3024, 4032)).toEqual({ width: 1200, height: 1600 });
  });
  it("leaves a small one alone, and never makes a side 0", () => {
    expect(fit(640, 480)).toEqual({ width: 640, height: 480 });
    expect(fit(20_000, 3)).toEqual({ width: 1600, height: 1 });
  });
});

describe("drawing", () => {
  const stroke = (points: number[], colour = "#211d47"): Stroke => ({ colour, size: 14, points });

  it("finds the same place on the sheet however large the sheet is shown", () => {
    expect(onSheet({ clientX: 110, clientY: 220 }, { left: 10, top: 20, width: 200, height: 250 }, tallSheet)).toEqual([640, 1280]);
    expect(onSheet({ clientX: 60, clientY: 120 }, { left: 10, top: 20, width: 100, height: 125 }, tallSheet)).toEqual([640, 1280]);
  });

  it("leaves out points where the finger hardly moved", () => {
    const line = stroke([]);
    expect([addPoint(line, [10, 10]), addPoint(line, [11, 11]), addPoint(line, [20, 10])]).toEqual([true, false, true]);
    expect(line.points).toEqual([10, 10, 20, 10]);
  });

  it("knows an empty sheet, also after rubbing out", () => {
    expect(isBlank([])).toBe(true);
    expect(isBlank([stroke([1, 1], eraser(14).colour)])).toBe(true);
    expect(isBlank([stroke([1, 1])])).toBe(false);
    expect(hasInk([255, 255, 255, 255, 255, 255, 255, 255])).toBe(false);
    expect(hasInk([255, 255, 255, 255, 33, 29, 71, 255])).toBe(true);
  });

  it("paints a tap as a dot, on a white sheet", () => {
    const { did, pen } = pretendPen();
    paint(pen, tallSheet, [stroke([50, 60])]);
    expect(did[0]).toBe("rect 0 0 1280 1600");
    expect(did[1]).toMatch(/^arc 50 60 7 /);
    expect(pen.fillStyle).not.toBe(white);
  });

  it("shows the same line while the finger moves and after it is lifted", () => {
    const points = [0, 0, 10, 0, 20, 10, 30, 30];
    const live = pretendPen();
    for (let n = 2; n <= points.length; n += 2) paintNewest(live.pen, stroke(points.slice(0, n)));
    const whole = pretendPen();
    paint(whole.pen, tallSheet, [stroke(points)]);
    const curves = (did: string[]) => did.filter((step) => step.startsWith("curve"));
    expect(curves(live.did)).toHaveLength(2);
    expect(curves(live.did)).toEqual(curves(whole.did));
  });
});

describe("which ending a call was about", () => {
  const story = (n: number, teller: number, kind: "story" | "recipe" = "story") => ({ id: id(n), title: `S${n}`, teller_id: id(teller), kind });
  const stories = [story(10, 3), story(11, 4), story(12, 3), story(13, 3, "recipe"), story(14, 3), story(15, 3)];
  const ids = (wanted?: string | string[]) => endingsOf(stories, id(3), wanted).map((e) => e.id);

  it("takes the story from the address", () => expect(ids(id(14))).toEqual([id(14)]));
  it("offers the newest three of this grandparent if there is none", () => expect(ids()).toEqual([id(10), id(12), id(14)]));
  it("doesn't trust the address", () => {
    for (const odd of [id(11), id(13), id(99), "", "x", "//evil.example", [id(14)], ["a", "b"]]) expect(ids(odd)).toEqual(ids());
  });
  it("offers nothing without stories", () => expect(endingsOf([], id(3), id(10))).toEqual([]));

  it("travels in the address of the call, and never reaches the grandparent's side", () => {
    expect(callAddress(id(3), id(10))).toBe(`/call?with=${id(3)}&story=${id(10)}`);
    expect(callAddress(id(3))).toBe(`/call?with=${id(3)}`);
    const nani = { id: id(3), role: "grandparent" as const, display_name: "Lakshmi", called_as: "Nani", language: "hi-IN", calls_off: false };
    expect(callProps(nani, [nani], nani)?.endings).toBeUndefined();
  });
});

describe("the family book", () => {
  const drawing = (missing: boolean): BookDrawing => ({ id: id(1), width: 1, height: 1, url: null, missing });

  it("closes the line only for a drawing that arrived", () => {
    expect(drawingsFor([], true)).toEqual({ shown: [], closed: false });
    expect(drawingsFor([drawing(true)], true).closed).toBe(false);
    expect(drawingsFor([drawing(true), drawing(false)], false).closed).toBe(true);
  });
  it("shows a picture that never arrived to a parent only", () => {
    expect(drawingsFor([drawing(true)], true).shown).toHaveLength(1);
    expect(drawingsFor([drawing(true)], false).shown).toHaveLength(0);
  });

  it("has every text in every language of the grandparent's screens", () => {
    const english = Object.keys(elderText("en-IN").text.book);
    for (const code of ["hi-IN", "ta-IN", "bn-IN"]) {
      const { book } = elderText(code).text;
      expect(Object.keys(book)).toEqual(english);
      expect(book.drew("Meera")).toContain("Meera");
      expect(book.told("Nani", "3")).toMatch(/Nani.*3|3.*Nani/);
    }
  });
});
