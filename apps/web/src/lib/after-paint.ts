"use client";
import { useEffect, useState } from "react";

/**
 * The value, one painted frame late. Handing the footway network to the map takes about a second
 * of a slow phone's main thread, and it ran in the same task that put the home panel on screen, so
 * the panel waited for it. Passing it a frame later lets the panel paint first (SPEED-30, D-132).
 */
export function useAfterPaint<T>(value: T): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (Object.is(shown, value)) return;
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setShown(() => value));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [value, shown]);
  return shown;
}
