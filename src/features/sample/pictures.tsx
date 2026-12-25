import type { ReactNode } from "react";

/**
 * Pictures for the sample story, one for each card. Each shows what its own sentence says and
 * nothing more, so that none of them tells the ending.
 */
const thread = { fill: "none", strokeLinecap: "round", strokeWidth: 3, strokeDasharray: "9 8" } as const;

/** Looks to the right. The beak ends near 128, 40. */
function Crow({ at, open = false }: { at: string; open?: boolean }) {
  return (
    <g transform={at}>
      <path stroke="#211d47" strokeWidth="6" strokeLinecap="round" fill="none" d="M50 108v28m0 0-9 7m9-7 11 7M68 108v28m0 0-9 7m9-7 11 7" />
      <path fill="#211d47" d="M-34 100C-6 92-4 62 22 46 40 34 56 32 62 22c12-20 48-18 50 10 2 14-6 22-8 34-4 34-34 50-64 46-16-2-28 2-40 8-14 4-26 0-34-20z" />
      <path fill="#4b4a92" d="M-18 98C6 90 12 62 38 58c22-2 28 20 12 32-18 14-44 6-68 8z" />
      <path stroke="#9aa3e8" {...thread} d="M2 92c14-8 18-22 36-24M20 94c10-2 18-8 24-14" />
      {open ? <path fill="#f0a390" d="m110 24 32-6-24 14 20 10-28-2z" /> : <path fill="#f0a390" d="M110 24c14 0 24 6 32 16l-32 2z" />}
      <circle cx="92" cy="28" r="7" fill="#fff" /><circle cx="94" cy="28" r="3.5" fill="#211d47" />
    </g>
  );
}

function Pot({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path fill="#c4583f" d="M-32-54h64l-8 22c40 12 52 52 36 82-12 22-108 22-120 0-16-30-4-70 36-82z" />
      <ellipse cx="0" cy="-54" rx="36" ry="9" fill="#e8785f" /><ellipse cx="0" cy="-54" rx="25" ry="5" fill="#6b2430" />
      <path stroke="#ffd9cd" {...thread} d="M-60 4c30 14 90 14 120 0M-54 30c30 14 78 14 108 0" />
      <path stroke="#ffd9cd" strokeWidth="4" strokeLinecap="round" fill="none" d="m-40-14 12 12 12-12 12 12 12-12 12 12 12-12" />
    </g>
  );
}

const heat = (
  <>
    <path fill="#fbd9cf" d="M0 0h400v400H0z" />
    <circle cx="112" cy="112" r="44" fill="#e8785f" />
    <circle cx="112" cy="112" r="60" stroke="#e8785f" {...thread} strokeWidth={5} />
  </>
);

const pictures: ReactNode[] = [
  // One hot afternoon, a crow was very thirsty.
  <>
    {heat}
    <path fill="#f0a390" d="M0 268c120-40 270-36 400 0v132H0z" />
    <path stroke="#c4583f" {...thread} d="M20 300c50-12 90-16 130-18M280 288c40 4 70 8 104 16M110 352c70-12 140-12 210 0" />
    <path stroke="#7a3f35" strokeWidth="16" strokeLinecap="round" fill="none" d="M400 268c-90-4-160 14-262 6m170-4c-10-24-6-40-26-60" />
    <Crow at="translate(150 134)" open />
  </>,
  // He flew over the village, but found no water anywhere.
  <>
    <path fill="#cfe0fb" d="M0 0h400v400H0z" />
    <path fill="#fff" d="M34 92c4-22 34-24 42-6 24-6 36 18 20 28H42c-18 0-22-18-8-22zM300 62c4-18 28-20 34-6 20-4 30 16 16 24h-46c-14 0-18-14-4-18z" />
    <path fill="#e3b79c" d="M0 292c120-26 270-26 400 0v108H0z" />
    <path fill="#fff" d="M54 284h70v48H54zM176 296h64v44h-64zM282 280h70v50h-70z" />
    <path fill="#8c2d4c" d="m42 288 47-34 47 34z" /><path fill="#0f6472" d="m164 300 44-32 44 32z" /><path fill="#5a2b6b" d="m270 284 47-34 47 34z" />
    <path fill="#34418f" d="M80 306h18v26H80zM200 316h16v24h-16zM308 304h18v26h-18z" />
    <path stroke="#b0705a" {...thread} d="M30 362c110-14 230-14 340 0" />
    <path stroke="#34418f" {...thread} d="M52 214c10-66 60-92 104-84" />
    <path fill="#211d47" d="M150 158c28-20 60-22 86-10 10-14 40-14 44 8 0 12-10 18-22 18-26 20-68 22-124 4 0-8 6-14 16-20z" />
    <path fill="#4b4a92" d="M176 158c-14-44-52-66-84-70 4 40 30 74 70 84zM214 156c4-46 30-76 62-88 10 40-14 78-46 96z" />
    <path stroke="#9aa3e8" {...thread} d="M112 104c20 10 36 26 46 44M262 88c-14 14-24 32-28 52" />
    <path fill="#f0a390" d="m278 148 28 8-28 10z" /><circle cx="262" cy="152" r="5" fill="#fff" />
  </>,
  // Then he saw a clay pot in the yard of a house.
  <>
    <path fill="#bfe3dc" d="M0 0h400v400H0z" />
    <path fill="#fff" d="M0 98h204v176H0z" /><path fill="#8c2d4c" d="M0 58h188l40 46H0z" /><path stroke="#f0a390" {...thread} d="M6 90h196" />
    <path fill="#0f6472" d="M88 154h60v120H88z" /><path stroke="#7fc4bb" strokeWidth="4" d="M118 154v120" />
    <path fill="#f3c9ae" d="M0 268h400v132H0z" /><path stroke="#c4583f" {...thread} d="M18 370h360M20 300h110" />
    <path fill="#fff" d="M250 210h150v24H250zM262 234h16v36h-16zM300 234h16v36h-16zM338 234h16v36h-16z" />
    <Pot at="translate(206 296) scale(.92)" />
    <Crow at="translate(262 100) scale(-.8 .8) translate(-110 0)" />
  </>,
  // There was water in the pot, but far down. His beak couldn't reach it.
  <>
    <path fill="#cdeadf" d="M0 0h400v400H0z" />
    <path fill="#f3c9ae" d="M0 332h400v68H0z" /><path stroke="#c4583f" {...thread} d="M20 366h360" />
    <path fill="#e8785f" d="M148 146h136l-16 34c62 20 84 84 62 144-8 22-220 22-228 0-22-60 0-124 62-144z" />
    <path fill="#6b2430" d="M168 158h96l-14 34c54 14 74 72 58 122-6 14-178 14-184 0-16-50 4-108 58-122z" />
    <path fill="#5aa9d6" d="M121 290h190c0 10-2 18-4 24-6 12-176 12-182 0-2-6-4-14-4-24z" />
    <path stroke="#fff" {...thread} d="M134 298h164" />
    <Crow at="translate(66 34) rotate(24 60 60)" />
  </>,
  // The crow looked around. Some small pebbles were lying nearby.
  <>
    <path fill="#e6def5" d="M0 0h400v400H0z" />
    <path fill="#b59bd3" d="M0 214c80-44 150-40 206-6 60-36 130-34 194 0v60H0z" />
    <path fill="#f3c9ae" d="M0 254c120-22 280-22 400 0v146H0z" /><path stroke="#c4583f" {...thread} d="M16 284c40-8 70-10 100-12M300 276c30 2 60 6 86 10" />
    <Crow at="translate(136 146) scale(1.05)" />
    <g fill="#5d74cf"><ellipse cx="96" cy="344" rx="17" ry="11" /><ellipse cx="250" cy="352" rx="15" ry="10" /><ellipse cx="318" cy="324" rx="12" ry="8" /></g>
    <g fill="#8c2d4c"><ellipse cx="140" cy="360" rx="12" ry="8" /><ellipse cx="294" cy="352" rx="13" ry="9" /></g>
    <g fill="#fff"><ellipse cx="200" cy="334" rx="14" ry="9" /><ellipse cx="66" cy="318" rx="11" ry="7" /></g>
  </>,
];

/** From 0. The first one is the cover too. */
export function CrowPicture({ card, className = "" }: { card: number; className?: string }) {
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {pictures[card % pictures.length]}
    </svg>
  );
}
