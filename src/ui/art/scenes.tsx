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

export function NaniPicture({ className }: { className?: string }) {
  return (
    <Round className={className}>
      <path fill="#fbd9cf" d="M0 0h400v400H0z" />
      <path fill="#fff" d="M250 70h110v130H250z" />
      <path fill="#8fa8ea" d="M260 80h90v110h-90z" />
      <path stroke="#fff" strokeWidth="6" d="M305 80v110M260 134h90" />
      <path fill="#e8785f" d="M0 320h400v80H0z" />
      <path stroke="#fbd9cf" {...stitch} d="M20 358h360" />
      <Nani at="translate(74 76) scale(1.15)" />
    </Round>
  );
}

export function MeeraPicture({ className }: { className?: string }) {
  return (
    <Round className={className}>
      <path fill="#34418f" d="M0 0h400v400H0z" />
      <path fill="#1f2a6b" d="M210 62h120v112H210z" />
      <path fill="#fff4f1" d="M286 84a26 26 0 1 0 22 42 30 30 0 0 1-22-42z" />
      <path stroke="#8fa8ea" strokeWidth="7" fill="none" d="M210 62h120v112H210z" />
      <path fill="#2b3582" d="M0 308h400v92H0z" />
      <path stroke="#8fa8ea" {...stitch} d="M24 350h350" />
      <Meera at="translate(62 164) scale(1.15)" />
    </Round>
  );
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

export function BookPicture({ className }: { className?: string }) {
  return (
    <Round className={className}>
      <path fill="#e9e1f6" d="M0 0h400v400H0z" />
      <path fill="#5a2b6b" d="M62 132h276v164H62z" />
      <path fill="#fff" d="M74 122c50-16 96-10 126 12v156c-30-20-76-26-126-12zM326 122c-50-16-96-10-126 12v156c30-20 76-26 126-12z" />
      <path stroke="#b59bd3" strokeWidth="4" d="M200 134v154" />
      <circle cx="137" cy="196" r="34" fill="#cfe0fb" />
      <path stroke="#34418f" strokeWidth="6" strokeLinecap="round" fill="none" d="M120 204c8-22 26-22 34 0" />
      <path stroke="#8fa8ea" {...stitch} d="M226 170c26-8 50-8 76-2M226 200c26-8 50-8 76-2M226 230c18-6 34-6 48-4" />
    </Round>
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
