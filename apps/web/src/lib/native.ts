"use client";
/**
 * The iOS app (WIN-12, D-119): the same static export, inside a Capacitor shell.
 *
 * In the app, location, haptics and the share sheet go through native plugins instead of the browser's
 * APIs: Safari on iOS has no vibration at all, and a web view asks for location twice (once for the app,
 * once for the page). Everywhere else these fall back to the browser, so the website is unchanged.
 * The plugins load only inside the app, so they cost the website nothing.
 */

import { useEffect, useState } from "react";

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

/** True inside the iOS app, false in any browser. */
export function isNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}

/** isNative() for rendering: false on the server and the first paint, so the page hydrates the same. */
export function useNative(): boolean {
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isNative()), []);
  return native;
}

/** The public website. Share links from the app point here, since the app's own address only works inside it. */
const SITE = "https://causeway.richardthedesigner.com/";

/** Where a shared link should open: the website from the app, this page's address in a browser. */
export function pageBase(): string {
  return isNative() ? SITE : location.origin + location.pathname;
}

/** The parts of GeolocationPositionError the app reads. */
export interface GeoError {
  code: number;
  PERMISSION_DENIED: number;
}

type GeoOk = (pos: { coords: { longitude: number; latitude: number; accuracy: number; heading: number | null } }) => void;
type GeoFail = (e: GeoError) => void;

/** Plugin errors carry a message, not a code. Turned down or switched off counts as denied. */
function toGeoError(e: unknown): GeoError {
  const msg = e instanceof Error ? e.message : String(e);
  return { code: /denied|disabled|not authori[sz]ed/i.test(msg) ? 1 : 2, PERMISSION_DENIED: 1 };
}

/** Whether this device can give a position at all. */
export function canLocate(): boolean {
  return isNative() || (typeof navigator !== "undefined" && "geolocation" in navigator);
}

/** One position, as navigator.geolocation.getCurrentPosition. */
export function getPosition(ok: GeoOk, fail: GeoFail, opts: PositionOptions): void {
  if (!isNative()) {
    navigator.geolocation.getCurrentPosition(ok, fail, opts);
    return;
  }
  import("@capacitor/geolocation")
    .then(({ Geolocation }) => Geolocation.getCurrentPosition(opts))
    .then((p) => ok({ coords: { longitude: p.coords.longitude, latitude: p.coords.latitude, accuracy: p.coords.accuracy, heading: p.coords.heading ?? null } }))
    .catch((e) => fail(toGeoError(e)));
}

/** Follow the position, as navigator.geolocation.watchPosition. Returns a function that stops it. */
export function watchPosition(ok: GeoOk, fail: GeoFail, opts: PositionOptions): () => void {
  if (!isNative()) {
    const id = navigator.geolocation.watchPosition(ok, fail, opts);
    return () => navigator.geolocation.clearWatch(id);
  }
  let stopped = false;
  let id: string | null = null;
  const plugin = import("@capacitor/geolocation").then((m) => m.Geolocation);
  plugin
    .then((G) =>
      G.watchPosition(opts, (p, err) => {
        if (stopped) return;
        if (err || !p) return fail(toGeoError(err));
        ok({ coords: { longitude: p.coords.longitude, latitude: p.coords.latitude, accuracy: p.coords.accuracy, heading: p.coords.heading ?? null } });
      }),
    )
    .then((cbId) => {
      id = cbId;
      if (stopped) void plugin.then((G) => G.clearWatch({ id: cbId }));
    })
    .catch((e) => !stopped && fail(toGeoError(e)));
  return () => {
    stopped = true;
    if (id) void plugin.then((G) => G.clearWatch({ id: id! }));
  };
}

/**
 * A tap you can feel with each spoken instruction: three for a hazard, one otherwise. On iPhone this is the
 * Taptic Engine, which Safari can't reach; in a browser it is navigator.vibrate where there is one.
 */
export function buzz(hazard: boolean): void {
  if (!isNative()) {
    navigator.vibrate?.(hazard ? [60, 60, 60] : 80);
    return;
  }
  void import("@capacitor/haptics")
    .then(({ Haptics, NotificationType, ImpactStyle }) => (hazard ? Haptics.notification({ type: NotificationType.Warning }) : Haptics.impact({ style: ImpactStyle.Medium })))
    .catch(() => {});
}

/** Whether the phone's own share sheet is there. */
export function canShare(): boolean {
  return isNative() || (typeof navigator !== "undefined" && !!navigator.share);
}

/** Open the share sheet. Throws an AbortError if the person cancels, as navigator.share does. */
export async function share(text: string, url?: string): Promise<void> {
  if (!isNative()) {
    await navigator.share(url ? { text, url } : { text });
    return;
  }
  const { Share } = await import("@capacitor/share");
  try {
    await Share.share(url ? { text, url } : { text });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/cancel/i.test(msg)) throw new DOMException("Share cancelled", "AbortError");
    throw e;
  }
}

/**
 * Guidance with the screen locked (FEAT-109, D-124): the app's own GuidancePlugin (apps/ios). Positions keep
 * coming while the phone is locked, speech goes through iOS so it carries on there too, and the next turn
 * shows on the lock screen and in the Dynamic Island as a Live Activity. Only inside the app.
 */
interface GuidancePluginApi {
  start(o: { destination: string }): Promise<void>;
  update(o: LockScreen): Promise<void>;
  say(o: { text: string }): Promise<void>;
  stop(o: { arrived: boolean }): Promise<void>;
  addListener(event: "position", fn: (p: { lon: number; lat: number; accuracy: number; heading?: number }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(event: "error", fn: (e: { code: number }) => void): Promise<{ remove: () => Promise<void> }>;
}

/** What the lock screen shows: already worded and formatted by the app. */
export interface LockScreen {
  instruction: string;
  distance: string;
  /** An SF Symbol name (see turnSymbol). */
  symbol: string;
  hazard?: string;
  remaining: string;
  eta: string;
  arrived: boolean;
}

let guidance: Promise<GuidancePluginApi> | null = null;
function plugin(): Promise<GuidancePluginApi> {
  guidance ??= import("@capacitor/core").then(({ registerPlugin }) => registerPlugin<GuidancePluginApi>("Guidance"));
  return guidance;
}

/** The SF Symbol for a manoeuvre, from its type and short wording. */
export function turnSymbol(next: { type: string; short: string } | null): string {
  if (!next || next.type === "arrive") return "flag.checkered";
  if (next.type === "board" || next.type === "alight" || next.type === "change") return "tram.fill";
  if (/left/i.test(next.short)) return "arrow.turn.up.left";
  if (/right/i.test(next.short)) return "arrow.turn.up.right";
  return "arrow.up";
}

/**
 * Follow the position for a journey, as watchPosition does, but on into the background inside the app.
 * Returns a function that stops it, given whether the person arrived (the lock screen then says so for a while).
 */
export function startGuidance(destination: string, ok: GeoOk, fail: GeoFail): (arrived: boolean) => void {
  let stopped = false;
  const subs: Promise<{ remove: () => Promise<void> }>[] = [];
  void plugin().then((G) => {
    if (stopped) return;
    subs.push(
      G.addListener("position", (p) => !stopped && ok({ coords: { longitude: p.lon, latitude: p.lat, accuracy: p.accuracy, heading: p.heading ?? null } })),
      G.addListener("error", (e) => !stopped && fail({ code: e.code, PERMISSION_DENIED: 1 })),
    );
    return G.start({ destination });
  }).catch((e) => !stopped && fail(toGeoError(e)));
  return (arrived) => {
    stopped = true;
    for (const s of subs) void s.then((h) => h.remove());
    void plugin().then((G) => G.stop({ arrived })).catch(() => {});
  };
}

/** Show the journey on the lock screen. Does nothing outside the app. */
export function showOnLockScreen(v: LockScreen): void {
  if (!isNative()) return;
  void plugin().then((G) => G.update(v)).catch(() => {});
}

/** Say an instruction through iOS, so it carries on with the screen locked. False outside the app: use the browser's voice. */
export function sayNatively(text: string): boolean {
  if (!isNative()) return false;
  void plugin().then((G) => G.say({ text })).catch(() => {});
  return true;
}
