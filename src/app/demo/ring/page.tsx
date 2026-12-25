import type { Metadata } from "next";

import { SampleFrame } from "@/features/sample/frame";
import { TryCall } from "@/features/sample/try-call";

export const metadata: Metadata = {
  title: "Try a real call",
  // The other phone's address holds the secret of the call after a #. No other site gets to see where a visitor came from.
  referrer: "no-referrer",
};

export default function TryCallPage() {
  return (
    <SampleFrame>
      <TryCall />
    </SampleFrame>
  );
}
