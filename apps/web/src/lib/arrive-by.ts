/**
 * Arrive by a time (WIN-05, FEAT-05, D-114): find the latest time to leave
 * that still gets you there by then.
 *
 * A trip's length depends on when it starts (bus waits, timetables, after
 * dark, opening hours), so the leaving time is found by trying it: guess,
 * plan, move the guess by the difference, plan again. Walking-only trips
 * settle on the first or second try; trips with a ride on them settle in two
 * or three. This is the same fixed-point search journey planners use for
 * "arrive by" on frequency-based timetables (see D-114).
 *
 * `seconds(leave)` is how long the trip takes leaving then, including the
 * spare time for a ride's wait (`rideSpareSeconds`), or null if there's no
 * way at that time.
 */

export interface ArriveTiming {
  /** Leave by this time: the latest found, on the minute. */
  leaveAt: Date;
  /** When you'd get there leaving then, counting the spare time for waits. */
  arriveAt: Date;
  /** Even leaving now, you'd get there after the time asked for. */
  late: boolean;
}

const MIN = 60_000;
/** Close enough: arriving within this of the time asked for. */
const SLACK_MS = 2 * MIN;
const TRIES = 5;

const floorMinute = (t: number) => Math.floor(t / MIN) * MIN;

export function leaveFor(target: Date, earliest: Date, seconds: (leave: Date) => number | null): ArriveTiming | null {
  const goal = target.getTime();
  const first = floorMinute(earliest.getTime() + MIN - 1);
  const at = (leave: number): { leave: number; arrive: number } | null => {
    const s = seconds(new Date(leave));
    return s === null ? null : { leave, arrive: leave + s * 1000 };
  };
  // Already too late: leaving now is the best there is.
  const now = at(first);
  if (now && now.arrive > goal) return { leaveAt: new Date(first), arriveAt: new Date(now.arrive), late: true };

  let best = now && now.arrive <= goal ? now : null;
  let guess = Math.max(first, floorMinute(goal - 30 * MIN));
  const tried = new Set<number>([first]);
  for (let i = 0; i < TRIES && !tried.has(guess); i++) {
    tried.add(guess);
    const t = at(guess);
    if (!t) {
      // No way at that time (the last bus has gone): try earlier.
      guess = Math.max(first, guess - 15 * MIN);
      continue;
    }
    if (t.arrive <= goal && (!best || t.leave > best.leave)) best = t;
    if (t.arrive <= goal && goal - t.arrive < SLACK_MS) break;
    // Move by the difference. Arriving late by less than a minute still moves a whole minute.
    let next = floorMinute(t.leave + (goal - t.arrive));
    if (next === guess) next = t.arrive > goal ? guess - MIN : guess + MIN;
    guess = Math.max(first, next);
  }
  if (best) return { leaveAt: new Date(best.leave), arriveAt: new Date(best.arrive), late: false };
  // Nothing found that's on time and leaving now has no way either.
  return null;
}

/** How many departures an hour a ride's stop has at a time, as `busWait` reads them. */
export type RideWait = { seconds: number; perHour: number } | null;

/**
 * The extra wait to allow for each ride when you must be there by a time.
 * Routes count the average wait, half the gap between buses; arriving by a
 * time means allowing for the whole gap, so add the other half.
 */
export function rideSpareSeconds(waits: RideWait[]): number {
  return waits.reduce((s, w) => s + (w && w.perHour > 0 ? Math.round(3600 / (2 * w.perHour)) : 0), 0);
}

/** UK clock time, "18:12". */
const clock = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** The timing for one of the routes on offer: the plan's leaving time, with this route's own length and spare time. */
export function timingFor<T extends { arriveBy: string; leaveAt: string }>(t: T, minutes: number, spareS: number): T & { arriveAt: string; spareMin: number; late: boolean } {
  const arrive = new Date(t.leaveAt).getTime() + (minutes * 60 + spareS) * 1000;
  return { ...t, arriveAt: new Date(arrive).toISOString(), spareMin: Math.round(spareS / 60), late: arrive > new Date(t.arriveBy).getTime() + MIN };
}

/** What the route says when you asked to arrive by a time (D-114). `head` sits under the destination; `detail` with the route's lines. */
export function timingWords(t: { arriveBy: string; leaveAt: string; arriveAt: string; spareMin: number; late: boolean }, leavingNow: boolean): { head: string; detail: string | null } {
  const by = clock(t.arriveBy);
  const usual = clock(new Date(new Date(t.arriveAt).getTime() - t.spareMin * 60_000).toISOString());
  if (t.late) return { head: `Arrive about ${clock(t.arriveAt)}`, detail: leavingNow ? `Leaving now gets you there after ${by}.` : `This way gets you there after ${by}.` };
  const head = leavingNow ? `Leave now to arrive by ${by}` : `Leave by ${clock(t.leaveAt)} to arrive by ${by}`;
  const detail = t.spareMin > 0 ? `Usually there about ${usual}. That allows ${t.spareMin} min for a long wait at the stop.` : `Arriving about ${clock(t.arriveAt)}.`;
  return { head, detail };
}
