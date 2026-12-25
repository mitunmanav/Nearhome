import type { ReactNode } from "react";

import { Meera, Nani } from "./people";

/** Large pictures for the two big moments after a story: the call and the drawing. They stand on cloth. */
const stitch = { fill: "none", strokeLinecap: "round", strokeWidth: 3, strokeDasharray: "9 8" } as const;

function Wide({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 640 460" className={className} aria-hidden="true">
      {children}
    </svg>
  );
}

/** A phone with keys, ringing. About 130 wide and 270 high. */
function ButtonPhone({ at }: { at?: string }) {
  return (
    <g transform={at}>
      <path stroke="#f3b64c" strokeWidth="8" strokeLinecap="round" fill="none" d="M-18 34c-12 14-12 38 0 52M-42 18c-22 24-22 62 0 86M148 34c12 14 12 38 0 52M172 18c22 24 22 62 0 86" />
      <rect width="130" height="270" rx="26" fill="#211d47" />
      <rect x="6" y="6" width="118" height="258" rx="21" fill="none" stroke="#575379" strokeWidth="3" />
      <rect x="18" y="26" width="94" height="78" rx="8" fill="#d8eee6" />
      <path fill="#0f6472" d="M51 48h8l5 11-6 5c3 6 7 10 13 13l5-6 11 5v8c0 3-3 5-6 5-18-1-34-17-35-35 0-3 2-6 5-6z" />
      <rect x="20" y="118" width="26" height="12" rx="6" fill="#1c9b6f" />
      <rect x="84" y="118" width="26" height="12" rx="6" fill="#d14a63" />
      <rect x="53" y="114" width="24" height="20" rx="7" fill="#8fa8ea" />
      {[0, 1, 2, 3].flatMap((row) => [0, 1, 2].map((column) => <rect key={`${row}${column}`} x={20 + column * 33} y={146 + row * 27} width="24" height="18" rx="6" fill="#f3f6fb" />))}
    </g>
  );
}

/** Her old phone rings, and the thread between the two homes is whole for once. */
export function RingScene({ className }: { className?: string }) {
  return (
    <Wide className={className}>
      <circle cx="322" cy="104" r="42" fill="#fff4f1" />
      <ellipse cx="320" cy="418" rx="320" ry="38" fill="#451f54" />
      <path stroke="#b589c4" {...stitch} d="M40 432c170 22 390 22 560 0" />
      <path className="stroke-day" strokeWidth="7" strokeLinecap="round" fill="none" d="M196 268c-60-96-18-226 122-236 140-8 196 66 196 122" />
      <path className="stroke-lamp" strokeWidth="7" strokeLinecap="round" fill="none" d="M514 154v32" />
      <Nani at="translate(6 176) scale(1.12)" />
      <g transform="translate(420 190) scale(.93)">
        <path fill="#fbd9cf" d="M0 0h230v176H0z" />
        <path fill="#1f2a6b" d="M150 18h58v52h-58z" />
        <path fill="#fff4f1" d="M186 26a14 14 0 1 0 12 23 16 16 0 0 1-12-23z" />
        <Meera at="translate(14 50) scale(.86)" />
        <path stroke="#fff" strokeWidth="9" fill="none" d="M0 0h230v176H0z" />
      </g>
      <ButtonPhone at="translate(250 176) scale(.9)" />
    </Wide>
  );
}

/** A child's own picture inside the line, and the line is closed. Two people hand in hand, and no story's ending. */
export function DrawingScene({ className }: { className?: string }) {
  const crayon = { strokeWidth: 9, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  return (
    <Wide className={className}>
      <path className="stroke-day" strokeWidth="13" strokeLinecap="round" fill="none" d="M489.2 170A190 190 0 1 1 418.6 62.6" />
      <path className="stroke-lamp" strokeWidth="13" strokeLinecap="round" fill="none" d="M418.6 62.6A190 190 0 0 1 489.2 170" />
      <g transform="rotate(4 306 226)">
        <path fill="#fff" d="M186 112h244v226H186z" />
        <path {...crayon} stroke="#f3b64c" d="M226 156a16 16 0 1 0 1 0M226 130v-4M250 142l6-5M258 166h8" />
        <path {...crayon} stroke="#1c7a5a" d="M200 312c40-12 70 6 108-2s70-6 108 2" />
        <path {...crayon} stroke="#8c2d4c" d="M272 226l-24 70h52l-26-70M260 296v12M288 296v12" />
        <circle cx="272" cy="206" r="19" fill="none" stroke="#8c2d4c" strokeWidth="9" />
        <path {...crayon} strokeWidth="7" stroke="#575379" d="M256 196c4-16 28-16 32 0M291 194a9 9 0 1 0 1 0" />
        <path {...crayon} stroke="#34418f" d="M356 254l-18 46h38l-18-46M348 300v8M368 300v8" />
        <circle cx="357" cy="237" r="15" fill="none" stroke="#34418f" strokeWidth="9" />
        <path {...crayon} stroke="#211d47" d="M282 250l34 18 32-6M262 250l-26 22M366 264l22-18" />
        <path {...crayon} strokeWidth="6" stroke="#e8785f" d="M390 150c-10-18-30-4-14 12l14 14 14-14c16-16-4-30-14-12z" />
      </g>
      <g strokeWidth="0">
        <g transform="translate(430 330) rotate(28)"><rect width="150" height="30" rx="8" fill="#f3b64c" /><path fill="#fbe7b2" d="M36 0h70v30H36z" /><path fill="#f3b64c" d="M0 4-26 15 0 26z" /></g>
        <g transform="translate(420 386) rotate(8)"><rect width="150" height="30" rx="8" fill="#8fa8ea" /><path fill="#dfe8fb" d="M36 0h70v30H36z" /><path fill="#8fa8ea" d="M0 4-26 15 0 26z" /></g>
      </g>
    </Wide>
  );
}
