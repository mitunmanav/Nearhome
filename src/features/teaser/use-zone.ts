"use client";

import { useSyncExternalStore } from "react";

import { hereZone } from "./times";

const never = () => () => undefined;

/** This phone's time zone, or nothing while the page is drawn on the server, which may be anywhere. */
export const useZone = () => useSyncExternalStore(never, hereZone, () => null);
