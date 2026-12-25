"use client";

import Link from "next/link";

import type { CallProps } from "./call-props";
import { callWords, CallScreen } from "./call-screen";
import type { RoomOptions } from "./room";
import { useRoom } from "./use-room";

/** The call screen as its own page. Someone who comes here while the other side waits sees one button to join. */
export function CallPage({ call, openLine }: { call: CallProps; openLine?: RoomOptions["openLine"] }) {
  const line = useRoom({ ...call, silent: true, ...(openLine && { openLine }) });
  if (!line) return <div className="fixed inset-0 bg-night" />;
  return (
    <CallScreen
      {...line}
      call={call}
      back={
        <Link href="/open" prefetch={false} className="inline-flex min-h-13 items-center px-4 text-lg font-semibold text-day underline underline-offset-4">
          {callWords(call).text.back}
        </Link>
      }
    />
  );
}
