"use client";

import { useSyncExternalStore } from "react";
import { localCurrency } from "./fiat";

const never = () => () => {};

/** The reader's currency, from the browser's languages. US dollars on the server and in the first paint. */
export const useCurrency = () => useSyncExternalStore(never, localCurrency, () => "usd");

/** The reader's number format. en-US on the server and in the first paint, so the two match. */
export const useLocale = () => useSyncExternalStore(never, () => navigator.language || "en-US", () => "en-US");

let now = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const ticks = new Set<() => void>();
function subscribe(cb: () => void) {
  ticks.add(cb);
  now = Date.now();
  timer ??= setInterval(() => {
    now = Date.now();
    ticks.forEach((t) => t());
  }, 30_000);
  return () => {
    ticks.delete(cb);
    if (!ticks.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** The time, ticking every 30 seconds in the browser; 0 on the server, so nothing time-based renders there. */
export const useNow = () => useSyncExternalStore(subscribe, () => now, () => 0);
