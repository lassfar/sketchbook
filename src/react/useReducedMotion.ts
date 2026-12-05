import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

const subscribe = (onChange: () => void) => {
  const list = window.matchMedia(QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};
const read = () => window.matchMedia(QUERY).matches;
/** On the server there's no device setting: motion, until the page hydrates. */
const readOnServer = () => false;

/** `reduceMotion` if the project decides, else the device's setting, followed live. */
export function useReducedMotion(reduceMotion: boolean | undefined): boolean {
  const device = useSyncExternalStore(subscribe, read, readOnServer);
  return reduceMotion ?? device;
}
