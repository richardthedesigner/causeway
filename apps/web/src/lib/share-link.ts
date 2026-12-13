/**
 * Share a journey as a link (WIN-04, FEAT-11, D-094). The link holds the
 * city, the destination and, only when the sender picked one, the start.
 * Never the device, its limits or its name: those are health data and stay
 * on the phone (D-009). Whoever opens the link gets the journey planned for
 * their own device, and "Your location" is never put in a link, so it can't
 * give away where someone is.
 */
import { CITIES, type City } from "./cities";
import type { Place } from "./plan-types";

/** Five decimal places: about a metre, enough to find a door, no more. */
const DP = 5;
/** A shared point further than this from the city's start is not in that city's map. */
const MAX_FROM_CITY_M = 15_000;
const MAX_NAME = 80;

export interface SharedJourney {
  city: City;
  to: Place;
  /** Absent: the person opening the link starts from where they are. */
  from: Place | null;
}

const round = (x: number) => Number(x.toFixed(DP));

function metres(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** The link for a journey. `from` null: the sender is starting from where they are, which the link leaves out. */
export function shareUrl(base: string, cityId: string, to: Place, from: Place | null): string {
  const u = new URL(base);
  u.search = "";
  u.hash = "";
  const q = u.searchParams;
  q.set("c", cityId);
  q.set("to", `${round(to.lat)},${round(to.lon)}`);
  q.set("tn", to.name.slice(0, MAX_NAME));
  if (from) {
    q.set("f", `${round(from.lat)},${round(from.lon)}`);
    q.set("fn", from.name.slice(0, MAX_NAME));
  }
  return u.toString();
}

/** The text that goes with the link: where, and how it was planned. */
export function shareText(to: Place, etaHHMM: string | null): string {
  return etaHHMM ? `I'm heading to ${to.name}. I should be there about ${etaHHMM}. The way:` : `A way to ${to.name}, planned for whoever opens it:`;
}

function point(v: string | null, name: string | null, id: string, city: City): Place | null {
  if (!v) return null;
  const m = /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(v);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (metres({ lon, lat }, city.start) > MAX_FROM_CITY_M) return null;
  // Plain text, trimmed and cut: React escapes it, and nothing here is ever HTML.
  const clean = (name ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  return { id, name: clean || "A shared place", kind: "Shared with you", lon, lat };
}

/** The journey in a link, or null when there isn't one or it doesn't make sense for any of our cities. */
export function parseShare(search: string): SharedJourney | null {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const city = CITIES.find((c) => c.id === q.get("c"));
  if (!city) return null;
  const to = point(q.get("to"), q.get("tn"), `shared-to-${q.get("to")}`, city);
  if (!to) return null;
  // A start that doesn't parse is dropped, not the whole link: you can still start from where you are.
  const from = point(q.get("f"), q.get("fn"), `shared-from-${q.get("f")}`, city);
  return { city, to, from };
}

/** The address bar without the journey, so a reload or a copied URL doesn't carry it on. Other parameters (`v3`) stay. */
export function withoutShare(href: string): string {
  const u = new URL(href);
  for (const k of ["c", "to", "tn", "f", "fn"]) u.searchParams.delete(k);
  return u.toString();
}
