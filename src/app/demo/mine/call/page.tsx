import type { Metadata } from "next";

import { MyCall } from "@/features/sample/my-call";

export const metadata: Metadata = { title: "Call for the ending" };

export default function MyCallPage() {
  // Only plain booleans cross to the browser, never a setting's value.
  const practice = Boolean(
    process.env.SARVAM_AGENTS_KEY && process.env.SARVAM_AGENTS_ORG && process.env.SARVAM_AGENTS_WORKSPACE && process.env.SARVAM_AGENTS_APP,
  );
  const questions = Boolean(process.env.SARVAM_PLANNER_AGENT);
  return <MyCall practice={practice} questionsEnabled={questions} />;
}
