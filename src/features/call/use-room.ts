"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { useAwake } from "@/features/kid/use-awake";

import { supabaseLine } from "./line";
import { createRoom, type RoomOptions, type Room, type View } from "./room";
import { inCall } from "./steps";

export type Line = Omit<RoomOptions, "openLine"> & { openLine?: RoomOptions["openLine"] };

/** One call line for as long as the page is open. Nothing for a phone that has no line. */
export function useRoom(line: Line | null): { room: Room; view: View } | null {
  const [room] = useState(() => line && createRoom({ openLine: supabaseLine, ...line }));
  const view = useSyncExternalStore(room?.subscribe ?? nothing, room?.get ?? none, none);
  useEffect(() => room?.open(), [room]);
  useAwake(view !== null && inCall(view));
  return room && view ? { room, view } : null;
}

const none = () => null;
const nothing = () => () => undefined;
