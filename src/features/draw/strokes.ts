/**
 * A drawing is a list of strokes on a sheet of fixed size. The screen only shows the sheet
 * larger or smaller, so turning the phone changes nothing, and undo just leaves out the last stroke.
 */

export type Sheet = { width: number; height: number };
/** `points` holds x and y in turn, in sheet units. */
export type Stroke = { colour: string; size: number; points: number[] };

export const tallSheet: Sheet = { width: 1280, height: 1600 };
export const wideSheet: Sheet = { width: 1600, height: 1280 };

export const white = "#ffffff";
export const colours = [
  { name: "Dark blue", value: "#211d47" },
  { name: "Red", value: "#d63a4a" },
  { name: "Yellow", value: "#f3b64c" },
  { name: "Green", value: "#1c9a5f" },
  { name: "Blue", value: "#2f7fe0" },
];
export const sizes = [
  { name: "Thin", value: 14 },
  { name: "Middle", value: 32 },
  { name: "Thick", value: 72 },
];

/** Rubbing out paints in the colour of the paper, and needs a wider brush than drawing. */
export const eraser = (size: number) => ({ colour: white, size: size * 2 });

/** Only rubbing out leaves an empty sheet. */
export const isBlank = (strokes: Stroke[]) => strokes.every((stroke) => stroke.colour === white);

/** From a place on the screen to a place on the sheet. */
export function onSheet(at: { clientX: number; clientY: number }, box: { left: number; top: number; width: number; height: number }, sheet: Sheet): [number, number] {
  return [Math.round(((at.clientX - box.left) / box.width) * sheet.width), Math.round(((at.clientY - box.top) / box.height) * sheet.height)];
}

/** Adds a point, unless the finger has hardly moved. Says if it did. */
export function addPoint(stroke: Stroke, [x, y]: [number, number]) {
  const { points } = stroke;
  if (points.length && Math.hypot(x - points[points.length - 2], y - points[points.length - 1]) < 3) return false;
  points.push(x, y);
  return true;
}

export type Pen = Pick<
  CanvasRenderingContext2D,
  "beginPath" | "moveTo" | "lineTo" | "quadraticCurveTo" | "arc" | "fill" | "stroke" | "fillRect" | "fillStyle" | "strokeStyle" | "lineWidth" | "lineCap" | "lineJoin"
>;

/** Curves run from the middle of one step to the middle of the next, so corners come out round. */
function curve(pen: Pen, points: number[], step: number) {
  const [ax, ay, bx, by] = points.slice(step * 2 - 2, step * 2 + 2);
  const [x, y] = [(ax + bx) / 2, (ay + by) / 2];
  if (step === 1) pen.lineTo(x, y);
  else pen.quadraticCurveTo(ax, ay, x, y);
}

function dip(pen: Pen, stroke: Stroke) {
  pen.strokeStyle = pen.fillStyle = stroke.colour;
  pen.lineWidth = stroke.size;
  pen.lineCap = pen.lineJoin = "round";
  pen.beginPath();
}

/** Paints only the newest step, while the finger is still moving. */
export function paintNewest(pen: Pen, stroke: Stroke) {
  const { points } = stroke;
  const step = points.length / 2 - 1;
  if (step < 1) return paintStroke(pen, stroke);
  dip(pen, stroke);
  if (step === 1) pen.moveTo(points[0], points[1]);
  else pen.moveTo((points[step * 2 - 4] + points[step * 2 - 2]) / 2, (points[step * 2 - 3] + points[step * 2 - 1]) / 2);
  curve(pen, points, step);
  pen.stroke();
}

function paintStroke(pen: Pen, stroke: Stroke) {
  const { points, size } = stroke;
  if (points.length < 2) return;
  dip(pen, stroke);
  if (points.length === 2) {
    // A tap makes a dot.
    pen.arc(points[0], points[1], size / 2, 0, Math.PI * 2);
    return pen.fill();
  }
  pen.moveTo(points[0], points[1]);
  for (let step = 1; step < points.length / 2; step++) curve(pen, points, step);
  pen.lineTo(points[points.length - 2], points[points.length - 1]);
  pen.stroke();
}

export function paint(pen: Pen, sheet: Sheet, strokes: Stroke[]) {
  pen.fillStyle = white;
  pen.fillRect(0, 0, sheet.width, sheet.height);
  strokes.forEach((stroke) => paintStroke(pen, stroke));
}
