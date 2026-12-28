import type { Metadata } from "next";

import { SampleCall } from "@/features/sample/call";
import { SampleFrame } from "@/features/sample/frame";
import { child, sampleQuestions, sampleStory, teller } from "@/features/sample/sample";
import { helperNumber } from "@/lib/sarvam/phone";
import { NaniPicture } from "@/ui/art/scenes";

export const metadata: Metadata = { title: "Sample call" };

/** Says what a call is, and makes none. The real call screen would ask for the microphone. */
export default function SampleCallPage() {
  return (
    <SampleFrame step="The call">
      {SampleCall({
        teller,
        child,
        language: sampleStory.language,
        title: sampleStory.title,
        questions: sampleQuestions,
        face: <NaniPicture />,
        ring: "/demo/ring",
        draw: "/demo/draw",
        helper: helperNumber(),
      })}
    </SampleFrame>
  );
}
