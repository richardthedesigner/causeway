"use client";
import { Check, Share, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { City } from "@/lib/cities";
import { formatBytes } from "@/lib/city-pack";
import type { InstallWay } from "@/lib/install";
import type { CityPack } from "@/lib/use-city-pack";

const SEEN_KEY = "causewayside.offline-card.v1";

/** Cities whose card has been answered ("Not now" or done), so it never comes back for them. */
function seen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function markSeen(id: string) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...seen(), id])]));
  } catch {
    /* Private mode: the card comes back next visit, which is fine. */
  }
}

/** Safari's steps for the home screen. iOS 26 moved Share into the More menu beside the address bar. */
export function IosSteps({ className }: { className?: string }) {
  return (
    <ol className={`m-0 grid gap-1 pl-6 text-sm ${className ?? ""}`}>
      <li>
        In Safari, tap Share <Share aria-hidden className="inline size-4 align-[-2px]" /> (on iOS 26 it&apos;s in the More menu beside the address bar).
      </li>
      <li>Tap Add to Home Screen.</li>
      <li>Leave Open as Web App on, and tap Add.</li>
    </ol>
  );
}

/**
 * "Use it with no signal" on the home sheet (WIN-07, D-118). One decision: keep this city on the phone,
 * and install the app where the browser lets us ask. Shown only once someone has planned or saved a
 * place, never on a first visit, and never again for a city once answered (web.dev: promote install
 * where it fits, let people say no, and remember it). Everything here is also in "Your data", for later.
 */
export function OfflineCard({ city, pack, way, install, engaged }: { city: City; pack: CityPack; way: InstallWay; install: () => Promise<boolean>; engaged: boolean }) {
  const [hidden, setHidden] = useState(true);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setHidden(seen().includes(city.id));
    setDone(false);
  }, [city.id]);

  const canInstall = way === "prompt";
  const keepable = pack.supported && pack.kept === false;
  if (hidden || !engaged) return null;
  if (!done && !pack.progress && !keepable && !canInstall) return null;

  const close = () => {
    markSeen(city.id);
    setHidden(true);
  };
  const go = async () => {
    // The browser's prompt needs this tap, so it goes first; the download carries on behind it.
    const asked = canInstall ? install() : Promise.resolve(false);
    if (keepable) await pack.keep();
    await asked;
    markSeen(city.id);
    setDone(true);
  };

  const size = pack.bytes != null ? `up to ${formatBytes(pack.bytes)}` : null;
  const action = canInstall && keepable ? `Install and keep ${city.name}` : canInstall ? "Install the app" : `Keep ${city.name} offline`;

  return (
    <section aria-labelledby="offline-h" className="grid gap-3 rounded-[var(--band-radius,1rem)] border-2 border-ink bg-surface p-4">
      {pack.progress ? (
        <>
          <h2 id="offline-h" className="m-0 text-lg leading-tight font-bold">
            Keeping {city.name} on this phone
          </h2>
          <div
            role="progressbar"
            aria-labelledby="offline-h"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pack.progress.total ? Math.round((pack.progress.done / pack.progress.total) * 100) : 0}
            aria-valuetext={pack.progress.total ? `${formatBytes(pack.progress.done)} of ${formatBytes(pack.progress.total)}` : "Starting"}
            className="h-3 overflow-hidden rounded-full border-2 border-ink"
          >
            <div className="h-full bg-ink transition-[width]" style={{ width: `${pack.progress.total ? (pack.progress.done / pack.progress.total) * 100 : 0}%` }} />
          </div>
          <p className="m-0 text-sm text-muted">You can carry on planning while it downloads.</p>
        </>
      ) : done ? (
        <div role="status" className="grid gap-3">
          <h2 id="offline-h" className="m-0 flex items-center gap-2 text-lg leading-tight font-bold">
            <Check aria-hidden className="size-6 shrink-0" strokeWidth={3} />
            {pack.failed ? `Most of ${city.name} is on this phone` : `${city.name} is on this phone`}
          </h2>
          <p className="m-0 text-sm">
            {pack.failed
              ? "Some files didn't download. Try again from Your data when you have a better signal."
              : "Routes, search and the map work with no signal. Lift and flood news needs signal."}
          </p>
          {way === "ios" ? (
            <>
              <p className="m-0 text-sm font-bold">To open it like an app, add it to your home screen:</p>
              <IosSteps />
            </>
          ) : null}
          <Button variant="secondary" onClick={close} className="justify-self-start">
            Done
          </Button>
        </div>
      ) : (
        <>
          <h2 id="offline-h" className="m-0 flex items-center gap-2 text-lg leading-tight font-bold">
            <WifiOff aria-hidden className="size-6 shrink-0" />
            Use it with no signal
          </h2>
          <p className="m-0 text-sm">
            {keepable
              ? `Keep ${city.name} on this phone, so routes, search and the map work where the signal drops${size ? `. It's ${size}` : ""}.`
              : `${city.name} is already on this phone. Install the app to open it from your home screen.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={go}>
              {action}
            </Button>
            <Button variant="ghost" onClick={close}>
              Not now
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
