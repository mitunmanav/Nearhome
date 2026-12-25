"use client";

import { useEffect, useRef, type PointerEvent } from "react";

import { addPoint, onSheet, paint, paintNewest, type Sheet, type Stroke } from "./strokes";

type Props = {
  sheet: Sheet;
  strokes: Stroke[];
  brush: Pick<Stroke, "colour" | "size">;
  disabled: boolean;
  /** The finger is down. From now on the sheet must keep its shape. */
  onBegin: () => void;
  onStroke: (stroke: Stroke) => void;
};

/** The sheet of paper. One finger draws, and others are ignored, so a resting hand doesn't leave marks. */
export function Canvas({ sheet, strokes, brush, disabled, onBegin, onStroke }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef<{ finger: number; stroke: Stroke } | null>(null);

  useEffect(() => {
    const pen = canvas.current?.getContext("2d");
    if (!pen) return;
    paint(pen, sheet, now.current ? [...strokes, now.current.stroke] : strokes);
  }, [sheet, strokes]);

  const follow = (event: PointerEvent<HTMLCanvasElement>) => {
    const pen = canvas.current?.getContext("2d");
    if (!pen || now.current?.finger !== event.pointerId) return;
    const { stroke } = now.current;
    const box = event.currentTarget.getBoundingClientRect();
    // A phone reports a fast finger in bundles. Each place in between makes the line rounder.
    const steps = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const step of steps.length ? steps : [event.nativeEvent]) if (addPoint(stroke, onSheet(step, box, sheet))) paintNewest(pen, stroke);
  };

  const begin = (event: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || now.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    now.current = { finger: event.pointerId, stroke: { ...brush, points: [] } };
    onBegin();
    follow(event);
  };

  const end = (event: PointerEvent<HTMLCanvasElement>) => {
    if (now.current?.finger !== event.pointerId) return;
    const { stroke } = now.current;
    now.current = null;
    onStroke(stroke);
  };

  return (
    <canvas
      ref={canvas}
      width={sheet.width}
      height={sheet.height}
      role="img"
      aria-label="Your paper"
      onPointerDown={begin}
      onPointerMove={follow}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(event) => event.preventDefault()}
      className="size-full cursor-crosshair touch-none rounded-2xl border-2 border-line bg-sheet [-webkit-touch-callout:none]"
    />
  );
}
