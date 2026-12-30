import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** The device's setting; none in a test's DOM (jsdom has no `matchMedia`). */
const media = (): MediaQueryList | undefined => window.matchMedia?.(QUERY);

const subscribe = (onChange: () => void) => {
  const list = media();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
};
const read = () => !!media()?.matches;
/** On the server there's no device setting: motion, until the page hydrates. */
const readOnServer = () => false;

/** `reduceMotion` if the project decides, else the device's setting, followed live. */
export function useReducedMotion(reduceMotion: boolean | undefined): boolean {
  const device = useSyncExternalStore(subscribe, read, readOnServer);
  return reduceMotion ?? device;
}
