import { qrCode } from "@/lib/qr";

/** Dark on white in every place, with the empty edge that cameras need. */
export function Qr({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const rows = qrCode(text);
  if (!rows) return null;
  const size = rows.length + 8;
  const path = rows.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join("");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={`rounded-2xl bg-[#ffffff] ${className}`}>
      <path d={path} fill="#17143a" />
    </svg>
  );
}
