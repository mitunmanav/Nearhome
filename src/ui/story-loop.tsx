/**
 * The whole idea in one picture: a loop that stops before it closes.
 * The gap is the ending, and only a call fills it.
 */
export function StoryLoop() {
  return (
    <svg viewBox="0 14 360 286" role="img" aria-label="Nani tells a story. Meera hears it at bedtime and asks, and then? The loop has a gap: the ending is told on a call." className="w-full">
      <path d="M262 58 A128 128 0 1 0 306 184" pathLength="100" fill="none" className="stroke-line" strokeWidth="10" strokeLinecap="round" strokeDasharray="0.1 5" />
      <path d="M306 184 A128 128 0 1 1 262 58" pathLength="100" strokeDasharray="100" fill="none" className="animate-draw stroke-ink" strokeWidth="7" strokeLinecap="round" />
      <circle cx="262" cy="58" r="13" className="animate-lamp fill-lamp" />

      <g className="font-heading" fontSize="19" fontWeight="700">
        <text x="180" y="134" textAnchor="middle" className="fill-ink">Nani tells a story</text>
        <text x="180" y="174" textAnchor="middle" className="fill-ink">Meera hears it at bedtime</text>
        <text x="180" y="214" textAnchor="middle" className="fill-ink">“And then?”</text>
      </g>
      <g className="font-heading fill-leaf" fontSize="17" fontWeight="700">
        <text x="352" y="100" textAnchor="end">The ending</text>
        <text x="352" y="121" textAnchor="end">is on a call</text>
      </g>
    </svg>
  );
}
