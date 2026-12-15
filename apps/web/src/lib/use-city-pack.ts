"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { City } from "./cities";
import { canKeep, dropCity, isKept, keepCity, loadSizes, packBytes, packFiles } from "./city-pack";

export interface CityPack {
  /** Whether this browser can keep a city (a service worker in control). */
  supported: boolean;
  /** Every file cached. Null while we look. */
  kept: boolean | null;
  /** Download size from the build's list, or null if unknown. */
  bytes: number | null;
  /** While downloading: bytes so far and in all. */
  progress: { done: number; total: number } | null;
  /** Files that failed last time (no signal, usually). */
  failed: number;
  keep: () => Promise<void>;
  remove: () => Promise<void>;
}

/** Keep the city on this phone, or take it off again (WIN-07). */
export function useCityPack(city: City): CityPack {
  const [supported, setSupported] = useState(false);
  const [kept, setKept] = useState<boolean | null>(null);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(0);
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    let live = true;
    const ok = canKeep();
    setSupported(ok);
    setKept(null);
    setFailed(0);
    if (!ok) return;
    loadSizes().then((s) => live && setSizes(s));
    isKept(city).then((k) => live && setKept(k));
    return () => {
      live = false;
      ctl.current?.abort();
    };
  }, [city]);

  const keep = useCallback(async () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setFailed(0);
    const n = await keepCity(city, sizes, (done, total) => setProgress({ done, total }), c.signal);
    if (c.signal.aborted) return;
    setProgress(null);
    setFailed(n);
    setKept(await isKept(city));
  }, [city, sizes]);

  const remove = useCallback(async () => {
    ctl.current?.abort();
    setProgress(null);
    await dropCity(city);
    setKept(false);
  }, [city]);

  return { supported, kept, bytes: packBytes(packFiles(city), sizes), progress, failed, keep, remove };
}
