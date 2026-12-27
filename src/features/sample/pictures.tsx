/**
 * Pictures for the sample story, one for each card, cut from the V4 illustration sheet
 * (public/nearhome/pages.webp, six panels: five crow scenes and Nani on the phone).
 * Each shows what its own sentence says and nothing more, so none of them tells the ending.
 */
const panels = ["0.6% 1%", "50% 1%", "99.4% 1%", "0.6% 99%", "50% 99%"];

/**
 * The first two pictures again, each in a small file of its own for the front page. Cut from the sheet
 * exactly as the walk shows them, so that the page needn't load all six for two small places.
 */
const smallCuts = ["/nearhome/crow-cover.webp", "/nearhome/crow-card.webp"] as const;

export function SmallCrow({ card, className = "" }: { card: 0 | 1; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block bg-no-repeat ${className}`}
      style={{ backgroundImage: `url('${smallCuts[card]}')`, backgroundSize: "100% 100%" }}
    />
  );
}

/** From 0. The first one is the cover too. */
export function CrowPicture({ card, className = "" }: { card: number; className?: string }) {
  const panel = panels[Math.abs(Math.trunc(card)) % panels.length];
  return (
    <span
      aria-hidden="true"
      className={`block bg-cover bg-center ${className}`}
      style={{ backgroundImage: "url('/nearhome/pages.webp')", backgroundSize: "305% 204%", backgroundPosition: panel }}
    />
  );
}
