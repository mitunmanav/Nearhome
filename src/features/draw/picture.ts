import type { PictureKind } from "./address";
import { paint, white, type Sheet, type Stroke } from "./strokes";

export type Picture = Sheet & { file: Blob };

const longestSide = 1600;

/** The size a photo is saved at. Small ones stay as they are. */
export function fit(width: number, height: number, longest = longestSide): Sheet {
  const scale = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const kindOf = (type: string): PictureKind | null => (type === "image/webp" ? "webp" : type === "image/jpeg" ? "jpg" : null);

/** True if anything on the sheet isn't white. `pixels` are red, green, blue and alpha in turn. */
export function hasInk(pixels: ArrayLike<number>) {
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 250 || pixels[i + 1] < 250 || pixels[i + 2] < 250) return true;
  return false;
}

function canvasOf({ width, height }: Sheet) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas");
  return { canvas, pen };
}

const encode = (canvas: HTMLCanvasElement, type: string, quality = 0.85) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** WebP is smaller. A browser that can't make it hands back a PNG without a word, so look at what really came. */
async function toPicture(canvas: HTMLCanvasElement, types = ["image/webp", "image/jpeg"]): Promise<Picture> {
  for (const type of types) {
    const file = await encode(canvas, type);
    if (file?.type === type) return { file, width: canvas.width, height: canvas.height };
  }
  throw new Error("picture not made");
}

/** Re-encodes a canvas until it fits. First lowers JPEG quality, then size, so writing stays readable. */
async function toBoundedPicture(canvas: HTMLCanvasElement, type: string, mostBytes: number): Promise<Picture> {
  const tryAt = async (sheet: HTMLCanvasElement, quality: number) => {
    const file = await encode(sheet, type, quality);
    return file?.type === type && file.size <= mostBytes ? file : null;
  };
  for (const quality of [0.85, 0.78, 0.7, 0.62, 0.55]) {
    const file = await tryAt(canvas, quality);
    if (file) return { file, width: canvas.width, height: canvas.height };
  }
  for (const scale of [0.85, 0.72, 0.6, 0.5, 0.42]) {
    const width = Math.max(1, Math.round(canvas.width * scale));
    const height = Math.max(1, Math.round(canvas.height * scale));
    const { canvas: smaller, pen } = canvasOf({ width, height });
    pen.fillStyle = white;
    pen.fillRect(0, 0, width, height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(canvas, 0, 0, width, height);
    for (const quality of [0.72, 0.62, 0.54]) {
      const file = await tryAt(smaller, quality);
      if (file) return { file, width, height };
    }
  }
  throw new Error("picture too large");
}

/** The drawing as a file, or nothing if everything on it was rubbed out. */
export async function drawnPicture(sheet: Sheet, strokes: Stroke[]): Promise<Picture | null> {
  const { canvas, pen } = canvasOf(sheet);
  paint(pen, sheet, strokes);
  return hasInk(pen.getImageData(0, 0, sheet.width, sheet.height).data) ? toPicture(canvas) : null;
}

/**
 * A photo of a paper drawing or a recipe, made smaller. It is always painted anew, and only the paint is saved,
 * so the place and the camera's details never leave the phone. An `<img>` turns the photo upright.
 */
export async function photoPicture(photo: File, { longest, types, mostBytes }: { longest?: number; types?: string[]; mostBytes?: number } = {}): Promise<Picture> {
  const url = URL.createObjectURL(photo);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("empty photo");
    const { canvas, pen } = canvasOf(fit(image.naturalWidth, image.naturalHeight, longest));
    // JPEG has no see-through parts and would turn them black.
    pen.fillStyle = white;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    return mostBytes ? await toBoundedPicture(canvas, types?.[0] ?? "image/jpeg", mostBytes) : await toPicture(canvas, types);
  } finally {
    URL.revokeObjectURL(url);
  }
}
