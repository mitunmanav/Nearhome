import { type ReactNode } from "react";

import { cloths, numberOf, type Cloth } from "./cloth";

/**
 * Places where a story may be told. A visitor's story picks its place and pictures from the words
 * of its shown cards (pictures.ts), so nothing after the stop point can give the ending away.
 * Families still pick a place by the story's number.
 *
 * What matters stands in the middle, because a picture is cut round in a hoop and wide on a patch.
 */
const stars = (
  <g fill="#fff" opacity=".75">
    <circle cx="66" cy="112" r="2.5" /><circle cx="118" cy="66" r="3" /><circle cx="176" cy="96" r="2" /><circle cx="236" cy="52" r="2.5" /><circle cx="338" cy="128" r="2.5" /><circle cx="300" cy="74" r="2" /><circle cx="92" cy="168" r="2" />
  </g>
);
const thread = { fill: "none", strokeLinecap: "round", strokeWidth: 3, strokeDasharray: "9 8" } as const;

type Place = { cloth: Cloth; draw: ReactNode };

const hills: Place = {
  cloth: "indigo",
  draw: (
    <>
      <path fill="#8fa8ea" d="M0 0h400v400H0z" />
      <circle cx="270" cy="122" r="44" fill="#fff4f1" />
      <path fill="#5d74cf" d="M0 232c64-66 118-64 176-8 48-58 126-78 224 6v170H0z" />
      <path fill="#3f51ae" d="M0 282c90-52 150-34 214-2 60-34 118-34 186-4v124H0z" />
      <path stroke="#a9bbf2" {...thread} d="M10 262c60-50 106-46 152-8M214 254c50-42 106-46 176-6" />
      <path fill="#fff" d="M120 262h84v58h-84z" />
      <path fill="#e8785f" d="m108 266 54-40 54 40z" />
      <path fill="#2b3582" d="M152 288h22v32h-22z" />
      <path fill="#8fa8ea" d="M130 276h14v14h-14zM182 276h14v14h-14z" />
      <path fill="#2b3582" d="M0 322c120-26 270-22 400 0v78H0z" />
      <path stroke="#8fa8ea" {...thread} d="M20 346c110-20 250-18 360 0" />
      <path fill="#1f7f6b" d="M268 324c-34-4-38-46-8-52 2-34 52-36 58-4 34 2 34 50 2 54z" />
      <path stroke="#133f49" strokeWidth="7" strokeLinecap="round" d="M292 330v-36m0 16 14-14" />
    </>
  ),
};

const tree: Place = {
  cloth: "peacock",
  draw: (
    <>
      <path fill="#bfe3dc" d="M0 0h400v400H0z" />
      <circle cx="82" cy="104" r="30" fill="#fff" />
      <path fill="#86c7bd" d="M0 268c110-44 290-42 400 0v132H0z" />
      <path fill="#0f6472" d="M0 318c110-26 280-26 400 0v82H0z" />
      <path stroke="#7a3f35" strokeWidth="30" strokeLinecap="round" d="M214 330V196" />
      <path stroke="#7a3f35" strokeWidth="13" strokeLinecap="round" fill="none" d="m214 236-60-46m60 60 62-54M152 192v44m128-46v40" />
      <path fill="#1d7c62" d="M92 194c-38-14-26-74 18-72 10-46 74-58 102-28 34-28 92-8 92 36 44 4 48 62 8 70-22 20-54 14-68-4-24 16-54 14-70-2-22 20-62 20-82 0z" />
      <path stroke="#8fd3b8" {...thread} d="M112 158c14-28 40-24 50-8M196 128c18-22 48-16 54 6M262 172c14-22 36-20 44-4" />
      <path stroke="#fff" strokeWidth="4" d="M136 196v98M176 196v98" />
      <path stroke="#e8785f" strokeWidth="12" strokeLinecap="round" d="M128 296h56" />
      <path stroke="#7fc4bb" {...thread} d="M24 350c110-20 240-20 352 0" />
    </>
  ),
};

const river: Place = {
  cloth: "jamun",
  draw: (
    <>
      <path fill="#f6c3c0" d="M0 0h400v400H0z" />
      <circle cx="200" cy="176" r="62" fill="#fff4f1" />
      <path fill="#b9709f" d="M0 196c60-34 112-26 160-2 62-40 160-40 240 0v40H0z" />
      <path fill="#7d4794" d="M0 226h400v174H0z" />
      <path stroke="#d9a4d6" {...thread} d="M20 258h110M250 254h130M60 340h120M236 348h110M150 236h96" />
      <path fill="#3d1a4d" d="M92 278c60 26 156 26 216 0-14 38-42 48-108 48s-94-10-108-48z" />
      <path fill="#fff" d="M146 280c4-46 104-46 108 0-34 10-74 10-108 0z" />
      <path stroke="#e8785f" strokeWidth="5" fill="none" d="M172 284c2-26 10-36 14-38m44 38c-2-26-10-36-14-38" />
      <path stroke="#3d1a4d" strokeWidth="6" strokeLinecap="round" d="m286 232-46 108" />
    </>
  ),
};

const well: Place = {
  cloth: "kokum",
  draw: (
    <>
      <path fill="#5b2a58" d="M0 0h400v400H0z" />
      {stars}
      <path fill="#fff4f1" d="M300 82a40 40 0 1 0 30 64 44 44 0 0 1-30-64z" />
      <path fill="#8c2d4c" d="M0 262c120-34 280-34 400 0v138H0z" />
      <path stroke="#d4808f" {...thread} d="M20 292c50-12 70-14 92-16M290 276c40 4 60 8 92 16" />
      <path stroke="#f0b7a4" strokeWidth="11" strokeLinecap="round" d="M134 262v-92m132 92v-92M122 172h156" />
      <path stroke="#fff" strokeWidth="4" d="M200 174v54" />
      <path fill="#e8785f" d="M180 228h40l-6 30h-28z" />
      <ellipse cx="200" cy="262" rx="82" ry="18" fill="#2c1034" />
      <path fill="#f3d8d0" d="M118 262c0 24 164 24 164 0v58c0 26-164 26-164 0z" />
      <path stroke="#b86d74" strokeWidth="4" fill="none" d="M120 294c10 20 150 20 160 0M160 282v24m44-20v26m42-30v24M182 310v22m46-22v20" />
    </>
  ),
};

const roofs: Place = {
  cloth: "indigo",
  draw: (
    <>
      <path fill="#cfe0fb" d="M0 0h400v400H0z" />
      <path fill="#fff" d="M36 118c4-22 34-24 42-6 24-6 36 18 20 28H44c-18 0-22-18-8-22zM296 184c4-18 28-20 34-6 20-4 30 16 16 24h-46c-14 0-18-14-4-18z" />
      <path fill="#e8785f" d="m232 66 50 44-34 54-52-42z" />
      <path stroke="#8c2d4c" strokeWidth="4" d="m232 66 16 98M196 122l86-12" />
      <path stroke="#34418f" strokeWidth="3" fill="none" d="M240 118c-50 44-10 90-84 140" />
      <path stroke="#e8785f" strokeWidth="5" fill="none" strokeLinecap="round" d="M248 164c22 14 4 28 20 44" />
      <path fill="#8fa8ea" d="M0 262h86v138H0zM304 246h96v154h-96z" />
      <path fill="#34418f" d="M72 288h112v112H72z" />
      <path fill="#5a2b6b" d="M184 262h128v138H184z" />
      <path fill="#fff" d="M94 312h20v24H94zM134 312h20v24h-20zM210 290h22v26h-22zM258 290h22v26h-22zM20 288h18v20H20zM340 276h20v22h-20z" />
      <path stroke="#cfe0fb" {...thread} d="M80 296h96M192 272h112" />
      <path fill="#2b3582" d="M142 262a11 11 0 1 1 22 0v28h-22z" />
    </>
  ),
};

const pond: Place = {
  cloth: "peacock",
  draw: (
    <>
      <path fill="#0f6472" d="M0 0h400v400H0z" />
      {stars}
      <circle cx="140" cy="108" r="36" fill="#fff4f1" />
      <path fill="#0a4a5a" d="M0 196c90-40 160-34 230-6 60-24 110-22 170 0v40H0z" />
      <path fill="#2f8f9b" d="M0 222h400v178H0z" />
      <path stroke="#9ad6d6" {...thread} d="M22 246h96M286 242h98M30 372h90M280 366h96M112 258h56" />
      <path fill="#1c7a5a" d="M80 320c0-18 96-18 96 0s-96 20-96 0zM240 344c0-18 100-18 100 0s-100 20-100 0zM266 278c0-12 66-12 66 0s-66 12-66 0z" />
      <path fill="#f7b9c2" d="M196 318c-50-4-60-40-58-52 22 0 38 12 46 24-2-22 6-42 14-50 10 8 18 28 16 50 8-12 24-24 46-24 2 14-10 50-64 52z" />
      <path fill="#fff" d="M198 316c-26-14-22-50 0-68 22 18 26 54 0 68z" />
    </>
  ),
};

const yard: Place = {
  cloth: "jamun",
  draw: (
    <>
      <path fill="#4a2560" d="M0 0h400v400H0z" />
      {stars}
      <path fill="#fff4f1" d="M104 84a34 34 0 1 0 32 50 38 38 0 0 1-32-50z" />
      <path fill="#e9c9dc" d="M184 156h216v150H184z" />
      <path fill="#e8785f" d="M168 164 210 116h190v48z" />
      <path stroke="#fff" {...thread} d="M186 154h206" />
      <path fill="#5a2b6b" d="M224 206h48v100h-48zM308 206h46v46h-46z" />
      <path fill="#a77bc6" d="M314 212h15v34h-15zM333 212h15v34h-15z" />
      <path fill="#7d4794" d="M0 300h400v100H0z" />
      <path stroke="#c79bdb" {...thread} d="M18 376h360" />
      <path stroke="#3a1a49" strokeWidth="9" strokeLinecap="round" d="M80 286v58m148-58v58" />
      <path fill="#fff" d="M70 284h168v22H70z" />
      <path stroke="#8c2d4c" strokeWidth="4" d="m82 286 16 18m8-18 16 18m8-18 16 18m8-18 16 18m8-18 16 18m8-18 16 18" />
      <rect x="76" y="262" width="52" height="24" rx="12" fill="#f0a390" />
    </>
  ),
};

const bridge: Place = {
  cloth: "kokum",
  draw: (
    <>
      <path fill="#fbd9cf" d="M0 0h400v400H0z" />
      <circle cx="292" cy="112" r="40" fill="#fff" />
      <path fill="#dd8d8c" d="M0 212 84 126l66 68 62-90 92 104 40-38 56 48v182H0z" />
      <path fill="#8c2d4c" d="M0 262h400v138H0z" />
      <path fill="#fbd9cf" d="M36 400v-56a40 40 0 0 1 80 0v56zM160 400v-56a40 40 0 0 1 80 0v56zM284 400v-56a40 40 0 0 1 80 0v56z" />
      <path stroke="#f0b7a4" {...thread} d="M8 280h386" />
      <path fill="#34418f" d="M64 206h84v48H64zM156 206h84v48h-84zM248 206h52c22 0 36 26 36 48h-88z" />
      <path fill="#fff" d="M74 216h18v16H74zM98 216h18v16H98zM122 216h18v16h-18zM166 216h18v16h-18zM190 216h18v16h-18zM214 216h18v16h-18zM260 216h20v16h-20zM288 216h12c10 0 14 8 18 16h-30z" />
      <path fill="#211d47" d="M80 250h20v12H80zM114 250h20v12h-20zM172 250h20v12h-20zM206 250h20v12h-20zM264 250h20v12h-20zM300 250h20v12h-20z" />
    </>
  ),
};

/** For a recipe: the kitchen, and nothing about the dish. */
const kitchen: Place = {
  cloth: "peacock",
  draw: (
    <>
      <path fill="#cdeadf" d="M0 0h400v400H0z" />
      <path stroke="#0f6472" strokeWidth="8" strokeLinecap="round" d="M70 110h260" />
      <path stroke="#0f6472" strokeWidth="5" strokeLinecap="round" fill="none" d="M126 112v44m74-44v30m76-30v40" />
      <path fill="#e8785f" d="M108 156h36c4 26-6 40-18 40s-22-14-18-40z" />
      <circle cx="200" cy="162" r="22" fill="#fff" />
      <path fill="#34418f" d="M262 152h28l-4 44h-20z" />
      <path fill="#0f6472" d="M0 316h400v84H0z" />
      <path stroke="#7fc4bb" {...thread} d="M20 344h360" />
      <path fill="#8c2d4c" d="M124 246h152c10 50-10 76-76 76s-86-26-76-76z" />
      <path fill="#f3d8d0" d="M112 234h176v16H112z" />
      <path stroke="#f0a390" {...thread} d="M136 282h128" />
      <path stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" d="M170 224c-10-12 10-16 0-30m30 30c-10-12 10-16 0-30m30 30c-10-12 10-16 0-30" />
    </>
  ),
};

const places = { hills, tree, river, well, roofs, pond, yard, bridge, kitchen };
export type PlaceName = keyof typeof places;
const forStories: PlaceName[] = ["hills", "river", "tree", "well", "roofs", "yard", "pond", "bridge"];

/** The picture of one story. It stays the same on every screen. */
export const placeFor = (id: string): PlaceName => forStories[numberOf(id) % forStories.length];

export const clothOf = (name: PlaceName): Cloth => places[name].cloth;
/** For a list, where two neighbours should not wear the same cloth. */
export const clothAt = (i: number): Cloth => cloths[i % cloths.length];

export function Place({ name, className = "" }: { name: PlaceName; className?: string }) {
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {places[name].draw}
    </svg>
  );
}
