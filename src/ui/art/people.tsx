/** Nani and Meera of the sample family. */

/** Sits and tells into her phone. About 200 wide and 220 high, standing on y 220. */
export function Nani({ at }: { at?: string }) {
  return (
    <g transform={at}>
      <path fill="#8c2d4c" d="M22 220c-10-62 8-108 58-118 54-8 88 40 98 118z" />
      <path fill="#f0a390" d="M72 104c-26 22-36 66-30 116h34c-8-44 0-84 26-114z" />
      <path stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="8 8" fill="none" d="M60 126c-14 26-18 56-14 90M88 122c-14 26-18 56-10 94" />
      <path fill="#b9784f" d="M74 84h32v26c-8 10-24 10-32 0z" />
      <circle cx="46" cy="58" r="19" fill="#d9dcea" />
      <circle cx="88" cy="60" r="40" fill="#c98a60" />
      <path fill="#eceef6" d="M50 66c-8-34 14-52 40-50 24 0 40 18 38 36-22 0-38-8-46-20-6 14-18 24-32 34z" />
      <path stroke="#211d47" strokeWidth="4" strokeLinecap="round" fill="none" d="M90 62c3-4 8-4 11 0M112 62c3-4 7-4 10 0M94 80c6 7 16 7 21 0" />
      <circle cx="56" cy="76" r="4.5" fill="#fff" />
      <path stroke="#b9784f" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" fill="none" d="m128 162 32 6 2-46" />
      <path stroke="#fff" strokeWidth="4" strokeLinecap="round" d="m138 156-3 16" />
      <rect x="150" y="82" width="24" height="42" rx="6" fill="#211d47" />
      <rect x="154" y="87" width="16" height="30" rx="2" fill="#cfe0fb" />
    </g>
  );
}

/** Lies in bed and listens. About 240 wide and 130 high, standing on y 130. */
export function Meera({ at }: { at?: string }) {
  return (
    <g transform={at}>
      <path fill="#7a3f35" d="M0 44h12v86H0zM228 72h12v58h-12z" />
      <path fill="#fff" d="M8 96h224v22H8z" />
      <rect x="14" y="62" width="82" height="38" rx="18" fill="#fff" />
      <path fill="#211d47" d="M34 66c-6-36 18-52 40-50 26 2 36 24 30 50l-10 26H44z" />
      <circle cx="72" cy="60" r="29" fill="#b9784f" />
      <path fill="#211d47" d="M42 58c0-26 16-36 32-34 18 0 28 14 28 32-16-2-26-8-32-18-6 10-14 16-28 20z" />
      <path stroke="#211d47" strokeWidth="3.5" strokeLinecap="round" fill="none" d="M58 64c3 3 7 3 10 0M80 64c3 3 7 3 10 0M69 77c4 4 9 4 12 0" />
      <path fill="#0f6472" d="M82 104c4-26 40-36 76-32 40 4 74 12 74 46H82z" />
      <path fill="#e8785f" d="M112 78l24-6 4 46h-28zM178 76l24 8v34h-24z" />
      <path stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 7" fill="none" d="M92 100c40-6 90-6 132 0M106 82v34M172 76v40" />
      <rect x="98" y="84" width="20" height="32" rx="5" fill="#211d47" transform="rotate(-14 108 100)" />
      <path fill="#b9784f" d="M88 104c2-10 18-12 22-4s-2 14-10 14-13-4-12-10z" />
    </g>
  );
}

/** A quilt patch hanging in the evening: her house, small and far away. */
export function House({ at, wall = "#fff", roof = "#e8785f", door = "#2b3582" }: { at?: string; wall?: string; roof?: string; door?: string }) {
  return (
    <g transform={at}>
      <path fill={wall} d="M20 80h200v120H20z" />
      <path fill={roof} d="M0 88 44 28h152l44 60z" />
      <path stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="8 8" d="M24 78h192" />
      <path fill={door} d="M44 116h50v84H44z" />
      <path fill={door} d="M140 116h52v44h-52z" />
      <path stroke={wall} strokeWidth="5" d="M166 116v44M69 116v84" />
    </g>
  );
}
