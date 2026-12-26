import type { ReactNode } from "react";

import { House, Meera, Nani } from "./people";

/** Pictures of the app's own idea: somebody tells, somebody listens, and the thread between them has a gap. */
const stitch = { fill: "none", strokeLinecap: "round", strokeWidth: 3, strokeDasharray: "9 8" } as const;

function Round({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {children}
    </svg>
  );
}

/** A square crop of the V4 faces sheet (public/nearhome/faces.webp): Nani top left, Meera top right. */
function Face({ at, className = "" }: { at: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block bg-center bg-no-repeat ${className}`}
      style={{ backgroundImage: "url('/nearhome/faces.webp')", backgroundSize: "200% 200%", backgroundPosition: at }}
    />
  );
}

export function NaniPicture({ className = "" }: { className?: string }) {
  return <Face at="0% 0%" className={className} />;
}

export function MeeraPicture({ className = "" }: { className?: string }) {
  return <Face at="100% 0%" className={className} />;
}

export function PencilPicture({ className }: { className?: string }) {
  return (
    <Round className={className}>
      <path fill="#d8eee6" d="M0 0h400v400H0z" />
      <path fill="#fff" d="m92 108 190-24 32 212-190 24z" />
      <path stroke="#8fa8ea" strokeWidth="9" strokeLinecap="round" fill="none" strokeDasharray="1 18" d="M150 246c10-90 96-110 110-50" />
      <path fill="#e8785f" d="m226 268 82-124 30 20-82 124z" />
      <path fill="#f3d8d0" d="m226 268-8 42 38-22z" />
      <path fill="#211d47" d="m221 294-3 16 14-8z" />
      <path fill="#5a2b6b" d="m308 144 14-20 30 20-14 20z" />
    </Round>
  );
}

/** The V4 landing scene, for the family book. */
export function BookPicture({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block bg-cover bg-[94%_center] ${className}`}
      style={{ backgroundImage: "url('/nearhome/scene.webp')" }}
    />
  );
}

const sky = <path fill="#34418f" d="M0 0h400v400H0z" />;

/** Both of them, for the round picture on a phone. */
export function TogetherPicture({ className }: { className?: string }) {
  return (
    <Round className={className}>
      {sky}
      <Stars />
      <circle cx="196" cy="98" r="36" fill="#fff4f1" />
      <path fill="#4b5bb8" d="M0 250c90-60 180-60 260-20 50-20 90-20 140-10v180H0z" />
      <path fill="#2b3582" d="M0 312h400v88H0z" />
      <path stroke="#8fa8ea" {...stitch} d="M40 344h320" />
      <Nani at="translate(34 144) scale(.8)" />
      <Meera at="translate(208 226) scale(.72)" />
    </Round>
  );
}

function Stars() {
  return (
    <g fill="#fff" opacity=".7">
      <circle cx="70" cy="90" r="2.5" /><circle cx="116" cy="54" r="3" /><circle cx="286" cy="70" r="2.5" /><circle cx="330" cy="132" r="3" /><circle cx="96" cy="140" r="2" /><circle cx="262" cy="150" r="2" />
    </g>
  );
}

const nightStars = [[60, 90], [180, 40], [330, 120], [470, 60], [610, 150], [700, 40], [930, 60], [1010, 170], [1130, 80], [1250, 40], [1370, 130], [560, 250], [260, 230], [1200, 200]];

/** `from` leaves out the stars on the left, where words stand on the sky. Behind a word, a star looks like a stray dot. */
function Night({ from = 0 }: { from?: number }) {
  return (
    <g fill="#fff" opacity=".65">
      {nightStars.map(([x, y], i) => x >= from && <circle key={x} cx={x} cy={y} r={i % 3 ? 2.5 : 3.5} />)}
    </g>
  );
}

/** Her room in a tall house in the city. */
function City({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path fill="#4b5bb8" d="M300 60h130v400H300zM-70 150h90v310h-90z" />
      <path fill="#8fa8ea" d="M322 90h30v34h-30zM374 90h30v34h-30zM322 150h30v34h-30zM374 210h30v34h-30zM322 270h30v34h-30zM-50 180h24v30h-24zM-50 240h24v30h-24z" opacity=".55" />
      <path fill="#5a2b6b" d="M0 0h310v460H0z" />
      <path stroke="#d9a4d6" {...stitch} d="M14 16h282M14 226h282" />
      <path fill="#fbd9cf" d="M24 52h262v152H24z" />
      <path stroke="#fff" strokeWidth="8" fill="none" d="M24 52h262v152H24z" />
      <Meera at="translate(36 72)" />
      <path fill="#a77bc6" d="M36 256h62v72H36zM124 256h62v72h-62zM212 256h62v72h-62zM36 356h62v72H36zM212 356h62v72h-62z" opacity=".55" />
    </g>
  );
}

/** Two homes far apart. The thread between them loops around the moon and stops just before her window. */
export function EveningWide({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 620" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <Night from={720} />
      <circle cx="806" cy="196" r="58" fill="#fff4f1" />
      <path fill="#4b5bb8" d="M0 470c160-90 330-90 470-30 160-90 330-80 470-10 170-70 330-70 500 0v190H0z" />
      <path fill="#2b3582" d="M0 548c240-60 480-50 720-20s480 4 720-10v102H0z" />
      <path stroke="#8fa8ea" {...stitch} d="M10 578c230-50 470-40 710-14s480 4 700-10" />
      <City at="translate(1056 176)" />
      <House at="translate(40 346) scale(1.05)" />
      <Nani at="translate(272 356) scale(.92)" />
      <path
        d="M430 424C520 520 660 520 770 412 900 284 930 96 806 78 690 64 650 236 742 330 830 414 950 372 1010 322"
        pathLength="100"
        strokeDasharray="100"
        fill="none"
        className="animate-draw stroke-day"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx="1042" cy="294" r="13" className="animate-lamp fill-lamp" />
    </svg>
  );
}

/** The same evening for an upright tablet: closer together, and the moon higher. */
export function EveningTall({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 820 560" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <g transform="scale(.62)"><Night /></g>
      <circle cx="366" cy="150" r="50" fill="#fff4f1" />
      <path fill="#4b5bb8" d="M0 410c130-80 260-80 400-20 130-60 270-60 420 0v170H0z" />
      <path fill="#2b3582" d="M0 492c240-50 560-50 820 0v68H0z" />
      <path stroke="#8fa8ea" {...stitch} d="M10 522c240-44 560-44 800 0" />
      <City at="translate(520 150) scale(.92)" />
      <Nani at="translate(46 272) scale(1.14)" />
      <path
        d="M246 344C340 420 440 350 456 236 470 120 420 46 350 52 262 62 252 190 326 244 386 284 444 278 480 254"
        pathLength="100"
        strokeDasharray="100"
        fill="none"
        className="animate-draw stroke-day"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <circle cx="506" cy="234" r="11.5" className="animate-lamp fill-lamp" />
    </svg>
  );
}
