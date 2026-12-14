/**
 * TfL Crowding (DATA-40, D-097): how busy a Tube station usually is, in 15-minute
 * bands, and how busy it is now. On a Tube leg the app says "usually busy around
 * 08:45" and, when a quieter time is close, "usually quieter if you leave at 09:25".
 * A crowded platform and a full train matter more to someone using a wheelchair or
 * who finds crowds hard than to anyone else: the space may be taken and there is no
 * room to wait. TfL publishes this for the Tube only, not the DLR.
 */

export interface CrowdingFile {
  source: string;
  licence: string;
  builtAt: string;
  /** By NaPTAN id (940G…): 96 bands a day from 00:00 London time, whole % of the station's usual busiest. */
  stations: Record<string, { name: string; days: Record<string, number[]> }>;
}

export type CrowdLevel = "quiet" | "busy" | "very busy";

/** TfL's own bands in its crowding widget: under 40% quiet, 70% and over very busy (survey §4.3). */
export function crowdLevel(pct: number): CrowdLevel {
  return pct < 40 ? "quiet" : pct < 70 ? "busy" : "very busy";
}

const RANK: Record<CrowdLevel, number> = { quiet: 0, busy: 1, "very busy": 2 };
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const LONDON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** London weekday (TfL's MON…SUN) and minute of the day. */
function londonClock(d: Date): { day: number; minute: number } {
  const p = Object.fromEntries(LONDON.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: WD[p.weekday!] ?? 0, minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}

/** The usual share at a station at a moment, or null when we have no profile for it. */
export function usualAt(file: CrowdingFile | null, naptan: string, at: Date): { pct: number; level: CrowdLevel } | null {
  const st = file?.stations[naptan];
  if (!st) return null;
  const { day, minute } = londonClock(at);
  const pct = st.days[DAYS[day]!]?.[Math.floor(minute / 15)];
  return pct == null ? null : { pct, level: crowdLevel(pct) };
}

export interface CrowdAdvice {
  level: CrowdLevel;
  /** When you reach the station. */
  at: Date;
  /** Leave at this time to reach the station in a quieter band, within the hour. Null if nothing quieter is close. */
  leaveFor: { leave: Date; level: CrowdLevel } | null;
}

/** Look this far ahead for a quieter time. Further than this is a different journey. */
const AHEAD_MIN = 60;

/**
 * What to say about one Tube leg: how busy the station usually is when you get there
 * (`leave` plus `minutesIn` to reach it), and the first leave time within the hour
 * that gets you there when it's usually a level quieter.
 */
export function crowdAdvice(file: CrowdingFile | null, naptan: string, leave: Date, minutesIn: number): CrowdAdvice | null {
  const at = new Date(leave.getTime() + minutesIn * 60_000);
  const now = usualAt(file, naptan, at);
  if (!now) return null;
  let leaveFor: CrowdAdvice["leaveFor"] = null;
  if (now.level !== "quiet") {
    // Step to the start of each later band, then back off the walk to the station; leave times are rounded up to 5 minutes.
    const startOfBand = at.getTime() - (londonClock(at).minute % 15) * 60_000 - at.getUTCSeconds() * 1000 - at.getUTCMilliseconds();
    for (let k = 1; k * 15 <= AHEAD_MIN; k++) {
      const arrive = new Date(startOfBand + k * 15 * 60_000);
      const u = usualAt(file, naptan, arrive);
      if (!u || RANK[u.level] >= RANK[now.level]) continue;
      const l = arrive.getTime() - minutesIn * 60_000;
      const five = 5 * 60_000;
      leaveFor = { leave: new Date(Math.max(leave.getTime(), Math.ceil(l / five) * five)), level: u.level };
      break;
    }
  }
  return { level: now.level, at, leaveFor };
}

/** TfL's live reading for a station: share of its usual busiest, right now. */
export async function fetchLiveCrowding(naptan: string, fetchImpl: typeof fetch = fetch): Promise<{ pct: number; level: CrowdLevel } | null> {
  const r = await fetchImpl(`https://api.tfl.gov.uk/crowding/${encodeURIComponent(naptan)}/Live`);
  if (!r.ok) throw new Error(`TfL crowding: HTTP ${r.status}`);
  const j = (await r.json()) as { dataAvailable?: boolean; percentageOfBaseline?: number };
  if (!j.dataAvailable || typeof j.percentageOfBaseline !== "number") return null;
  const pct = Math.round(j.percentageOfBaseline * 100);
  return { pct, level: crowdLevel(pct) };
}
