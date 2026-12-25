"use client";

import type { ReactNode } from "react";

import { TwoTaps } from "@/ui/two-taps";

import { colours, sizes } from "./strokes";

export type Brush = { colour: string; size: number; rubbing: boolean };

const spot = "grid size-[min(3rem,13.75vw)] shrink-0 place-items-center rounded-full border-2 transition-transform active:scale-95";
const ring = (on: boolean) => (on ? "border-ink" : "border-transparent");

type Props = { brush: Brush; onBrush: (change: Partial<Brush>) => void; started: boolean; canUndo: boolean; onUndo: () => void; onClear: () => void };

export function Tools({ brush, onBrush, started, canUndo, onUndo, onClear }: Props) {
  return (
    <>
      <div role="group" aria-label="Colours" className="flex justify-between">
        {colours.map(({ name, value }) => {
          const on = !brush.rubbing && brush.colour === value;
          return (
            <button key={value} type="button" aria-label={name} aria-pressed={on} onClick={() => onBrush({ colour: value, rubbing: false })} className={`${spot} ${ring(on)}`}>
              <span className="size-[80%] rounded-full" style={{ background: value }} />
            </button>
          );
        })}
        <button type="button" aria-label="Eraser" aria-pressed={brush.rubbing} onClick={() => onBrush({ rubbing: true })} className={`${spot} ${ring(brush.rubbing)}`}>
          <Mark>
            <path d="m4 15.5 9.6-9.6a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12.5 19H7.5zM9 10.5l6 6" />
          </Mark>
        </button>
      </div>
      <div className="flex items-center justify-between">
        <div role="group" aria-label="Thickness" className="flex">
          {sizes.map(({ name, value }) => (
            <button key={value} type="button" aria-label={name} aria-pressed={brush.size === value} onClick={() => onBrush({ size: value })} className={`${spot} ${ring(brush.size === value)}`}>
              <span className="rounded-full bg-ink" style={{ width: 4 + value / 3, height: 4 + value / 3 }} />
            </button>
          ))}
        </div>
        <button type="button" aria-label="Undo" disabled={!canUndo} onClick={onUndo} className={`${spot} border-line disabled:opacity-40`}>
          <Mark>
            <path d="M8 5 4 9l4 4M4.5 9H14a5 5 0 0 1 0 10H9" />
          </Mark>
        </button>
        <TwoTaps label="Start over" sure="Tap again" onSure={onClear} className={`w-30 ${started ? "" : "invisible"}`} />
      </div>
    </>
  );
}

function Mark({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
