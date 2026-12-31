/**
 * Who says a stretch is fine, and how long ago (FEAT-99). The dates are the oldest on the stretch, so a claim is never
 * made to look fresher than its weakest part. Pure.
 */
import type { SourceId } from "@causeway/graph";
import type { BandSource, StreetBand } from "./street-bands";

/** After this long a surface is worth a second look: streets get dug up and relaid. */
const STALE_YEARS = 3;

const year = (at: string) => at.slice(0, 4);
const month = (at: string) => new Date(at).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** What each source did, for the row, and who it is, for the detail. */
const WORDS: Partial<Record<SourceId, { did: string; who: string }>> = {
  osm: { did: "Mapped", who: "OpenStreetMap volunteers" },
  council: { did: "Council record", who: "the council's own records" },
  survey: { did: "Surveyed", who: "a survey on the street" },
  crowd: { did: "Reported", who: "people who went that way" },
  notes: { did: "Reported", who: "people who went that way" },
  mapillary: { did: "Seen in photos", who: "street photos" },
  "lidar-scotland": { did: "Surveyed", who: "a laser survey from the air" },
  "lidar-england": { did: "Surveyed", who: "a laser survey from the air" },
};

const say = (s: BandSource) => {
  const who = WORDS[s.source]?.who ?? "other map data";
  return s.at ? `${who}, ${month(s.at)}` : who;
};

/** The row's few words on the ground: "Mapped 2021", "Surface not mapped". Null for a stretch that isn't measured. */
export function sourceShort(b: Pick<StreetBand, "state" | "from">): string | null {
  if (b.state !== "measured" || !b.from) return null;
  const s = b.from.surface;
  if (!s) return "Surface not mapped";
  const did = WORDS[s.source]?.did ?? "From other map data";
  return s.at ? `${did} ${year(s.at)}` : did;
}

/** Both facts in full, for the stretch someone has chosen. */
export function sourceFull(b: Pick<StreetBand, "state" | "from">): string | null {
  if (b.state !== "measured" || !b.from) return null;
  const { slope, surface } = b.from;
  return [surface ? `Surface from ${say(surface)}.` : "Nobody has mapped the surface.", slope ? `Slope from ${say(slope)}.` : null].filter(Boolean).join(" ");
}

/** Old enough, or with no surface at all, that a fresh pair of eyes would help. */
export function wantsRecheck(b: Pick<StreetBand, "state" | "from">, now: Date): boolean {
  if (b.state !== "measured" || !b.from) return false;
  const s = b.from.surface;
  if (!s) return true;
  if (!s.at) return false;
  const old = new Date(now);
  old.setUTCFullYear(old.getUTCFullYear() - STALE_YEARS);
  return Date.parse(s.at) < old.getTime();
}
