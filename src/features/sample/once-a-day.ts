import { useSyncExternalStore } from "react";

/** One try a day in each browser. Only a polite limit: the real one is the visitors' pot in the database. */
const today = () => new Date().toDateString();
const never = () => () => undefined;

export function noteTry(key: string) {
  try {
    localStorage.setItem(key, today());
  } catch {}
}

export function useTriedToday(key: string) {
  return useSyncExternalStore(
    never,
    () => {
      try {
        return localStorage.getItem(key) === today();
      } catch {
        return false;
      }
    },
    () => false,
  );
}
