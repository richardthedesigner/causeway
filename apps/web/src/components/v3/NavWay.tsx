"use client";
import type { Hazard, Maneuver } from "@causeway/router";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { Accessibility, ArrowUp, ArrowUpLeft, ArrowUpRight, Bus, ChevronDown, ChevronUp, CornerUpLeft, CornerUpRight, Flag, MessageSquarePlus, TriangleAlert, Undo2, Volume2, VolumeX } from "lucide-react";
import { useMemo, useState } from "react";
import { NoSignal } from "@/components/NoSignal";
import { RouteStrip } from "@/components/RouteStrip";
import type { PlannedRoute } from "@/lib/plan-types";
import { type Ahead, bandAt, bandsAhead, placeBands, splitDistance, thenManeuver, turnGlyph, turnWords, wayAt, type PlacedBand } from "@/lib/nav-way";
import { SPEAK_LABEL, type SpeakMode } from "@/lib/speak";
import { Stone } from "./Stone";
import styles from "./navway.module.css";

const GLYPH = { left: CornerUpLeft, right: CornerUpRight, "bear-left": ArrowUpLeft, "bear-right": ArrowUpRight, ahead: ArrowUp, uturn: Undo2, ride: Bus, arrive: Flag } as const;

/** "120 m" as a large figure and a small unit. */
function Big({ text, className }: { text: string; className?: string }) {
  const { figure, unit } = splitDistance(text);
  return (
    <span className={className}>
      {figure}
      {unit ? <small>{unit}</small> : null}
    </span>
  );
}

export interface NavWayProps {
  route: PlannedRoute;
  unit: DistanceUnit;
  /** Where the journey ends, for the arrival. */
  to?: string;
  along: number;
  /** Metres to the next manoeuvre, from the navigator (or from the plan before the first fix). */
  toNext: number;
  next: Maneuver | null;
  arrived: boolean;
  offRoute: boolean;
  /** On the hazard now (the navigator's `hazard`). */
  onHazard: boolean;
  ahead: Hazard | null;
  aheadIn: number;
  /** Stops left on the ride you're on, counting yours (FEAT-92). Null when not riding or the stops aren't known. */
  stopsLeft?: number | null;
  eta: string;
  minutes: number;
  remaining: number;
  mode: "locating" | "live" | "preview";
  online: boolean;
  speak: SpeakMode;
  onSpeak: () => void;
  onNote: () => void;
  onReport: () => void;
  onEnd: () => void;
  device?: { label: string; others: { id: string; label: string }[]; onSwitch: (id: string) => void };
  /**
   * "How was it?" on arrival (FEAT-93). Good is saved at once and gives back where it was noted and how to undo
   * it; mixed and bad open the note sheet, so the person says where.
   */
  onHowWasIt?: (s: "good" | "mixed" | "bad") => { where: string; undo: () => void } | void;
}

const ANSWERS = [
  { s: "good", label: "Good" },
  { s: "mixed", label: "Mixed" },
  { s: "bad", label: "Bad" },
] as const;

/**
 * Turn-by-turn in design v3 (FEAT-87, D-091): the ribbon. Its own layout, not
 * today's screen on new tokens.
 *
 * 1. The next turn: the distance as a large figure (the route moment's time
 *    treatment), what to do in words, and "Then" when the turn after follows
 *    close behind (Apple Maps, Google Maps). The glyph sits on the fill of
 *    the ground you turn into, so a turn into unmeasured ground looks it.
 * 2. A hazard within 300 m (steep, setts, a kerb), before you reach it, so
 *    you can choose to stop or turn back (D-036).
 * 3. The way ahead as street bands, the ones you saw before GO, with you on
 *    the first and what's left of it. Turns are the joins between bands; the
 *    first unmeasured band ahead carries the stone.
 *
 * End sits where GO was. Arriving is a moment of its own. Every control is
 * at the bottom (D-035). Colour never says anything alone: each band, tile
 * and card names its state in words.
 */
export function NavWay(p: NavWayProps) {
  const { route, unit } = p;
  const fmt = (m: number) => formatDistance(Math.max(0, m), unit);
  const [asking, setAsking] = useState(false);
  // The street you're on and the next one, so the map keeps its room; the rest of the ribbon opens on a tap (FEAT-114).
  const [whole, setWhole] = useState(false);
  const [noted, setNoted] = useState<{ where: string; undo: () => void } | null>(null);
  const [undone, setUndone] = useState(false);
  const placed = useMemo(() => placeBands(route.streetBands ?? [], route.nav.length), [route]);
  const way = wayAt(placed, p.along);
  const into = p.next ? bandAt(placed, p.next.at + 1) : null;
  const then = thenManeuver(route.nav.maneuvers, p.next);
  const Glyph = GLYPH[turnGlyph(p.next)];
  const ThenGlyph = then ? GLYPH[turnGlyph(then)] : null;
  const unknownAhead = p.ahead?.kind === "unknown";
  const here = p.aheadIn <= 5;
  // On ground nobody has measured: Report becomes the invitation to say what it's like (the loop, D-084).
  const onUnknown = way?.now.band.state === "unknown" || (unknownAhead && here);
  const ahead = bandsAhead(placed, route.nav.maneuvers, p.along);
  const firstUnknown = ahead.findIndex((a) => a.placed.band.state === "unknown");
  const showing = whole ? ahead : ahead.slice(0, 1);
  // Folded away, the next unmeasured street still says it's coming.
  const later = !whole && firstUnknown > 0 ? ahead[firstUnknown]! : null;
  // Unmeasured ground is drawn in place in the ribbon, so only other hazards get a card.
  const card = p.ahead && !p.arrived && !unknownAhead ? p.ahead : null;

  return (
    <>
      <section aria-label={p.arrived ? "Arrived" : "Next instruction"} className={styles.top} data-map-cover="top">
        {p.arrived ? (
          <div className={styles.arrived}>
            <Stone state="fits" size={112} idle />
            <h2>You&apos;re there.</h2>
            {p.to ? <p>{p.to}</p> : null}
          </div>
        ) : p.offRoute ? (
          <div className={`${styles.turn} ${styles.off}`}>
            <p className="font-[family-name:var(--font-display)] text-2xl font-extrabold">Off the route</p>
            <p className="col-span-full">Finding a new way from here…</p>
          </div>
        ) : (
          <div className={styles.turn}>
            <span aria-hidden className={styles.tile} data-state={into?.band.state === "unknown" ? "unknown" : into?.band.state === "ride" || turnGlyph(p.next) === "ride" ? "ride" : "measured"}>
              <Glyph className="size-11" strokeWidth={2.6} />
            </span>
            <p className={styles.dist}>
              <span className="sr-only">In </span>
              <Big text={fmt(p.toNext)} />
            </p>
            <p className={styles.what}>
              {p.next ? turnWords(p.next.text, way, into) : ""}
              {into?.band.state === "unknown" && turnGlyph(p.next) !== "arrive" ? <span className="sr-only"> Nobody has measured the ground there.</span> : null}
            </p>
            {then && ThenGlyph ? (
              <p className={styles.then}>
                <span>Then</span>
                <ThenGlyph aria-hidden className="size-5" strokeWidth={2.6} />
                <span>{then.type === "board" ? `the ${then.short}` : turnWords(`${then.short}.`, way, bandAt(placed, then.at + 1)).slice(0, -1)}</span>
              </p>
            ) : null}
          </div>
        )}
        {card ? (
          <div className={styles.ahead} data-kind="hazard" data-here={here || p.onHazard ? "" : undefined}>
            <TriangleAlert aria-hidden className="size-7 shrink-0" strokeWidth={2.4} />
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p>
                <b>{card.title}</b>
                {card.detail ? <span className="block text-[0.9375rem]">{card.detail[0]!.toUpperCase() + card.detail.slice(1)}</span> : null}
                <span className={styles.in}>{here ? "Here now" : `In ${fmt(p.aheadIn)}`}</span>
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <section aria-label="Journey progress" className={styles.bottom} data-map-cover="bottom" data-layout={p.arrived ? "arrived" : "ribbon"} data-whole={whole ? "" : undefined}>
        {/* Focusable so the way ahead can be scrolled from the keyboard (axe: scrollable-region-focusable). */}
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="The way ahead">
          {p.arrived ? null : way ? (
            <ol id="v3-ahead" role="list" aria-label="The way ahead, street by street" className={styles.way}>
              <li>
                <NowBand placed={way.now} along={p.along} leftText={fmt(Math.round((ahead[0]?.inM ?? way.leftM) / 10) * 10)} stopsLeft={p.stopsLeft} />
              </li>
              {showing.map((a, i) => (
                <AheadBand key={a.placed.i} a={a} fmt={fmt} stone={i === firstUnknown} turn={whole} />
              ))}
              {later ? (
                <li className={styles.later}>
                  {later.placed.band.name}, in {fmt(Math.round(later.inM / 10) * 10)}: nobody has measured
                </li>
              ) : null}
            </ol>
          ) : (
            <RouteStrip strip={route.strip} along={p.along} unit={unit} />
          )}
        </div>

        <div className={styles.foot}>
        {!p.online ? <NoSignal compact /> : null}
        {p.mode !== "live" && !p.arrived ? <p className={styles.status}>{p.mode === "locating" ? "Finding your location…" : "A preview: live location isn't available here."}</p> : null}

        {p.arrived ? null : (
          <div className={styles.eta}>
            <span className={styles.clock}>
              <span className="sr-only">Arrive at </span>
              {p.eta}
            </span>
            <span>
              {p.minutes} min, {fmt(p.remaining)}
            </span>
            {ahead.length > 1 ? (
              <button type="button" className={styles.whole} aria-expanded={whole} aria-controls="v3-ahead" onClick={() => setWhole((v) => !v)}>
                Whole way
                {whole ? <ChevronDown aria-hidden className="size-5" strokeWidth={2.6} /> : <ChevronUp aria-hidden className="size-5" strokeWidth={2.6} />}
              </button>
            ) : null}
          </div>
        )}

        {asking && p.device ? (
          <div role="group" aria-labelledby="v3-switch-h" className={styles.switch}>
            <p id="v3-switch-h" className="font-bold">
              Switch device mid-journey?
            </p>
            <p className="text-sm text-[var(--moment-muted)]">The rest of the route will be re-planned from here for the device you pick.</p>
            {p.device.others.map((o) => (
              <button
                key={o.id}
                type="button"
                data-primary=""
                onClick={() => {
                  setAsking(false);
                  p.device!.onSwitch(o.id);
                }}
              >
                Switch to {o.label}
              </button>
            ))}
            <button type="button" onClick={() => setAsking(false)} autoFocus>
              Keep {p.device.label}
            </button>
          </div>
        ) : null}

        {p.arrived && p.onHowWasIt ? (
          noted ? (
            <div className={styles.noted}>
              <p role="status">
                <span className={styles.notedWord}>Noted.</span> {noted.where ? `It helps the next person on ${noted.where}.` : "Thank you."}
              </p>
              {/* The answer buttons are gone, so focus moves here (and scrolls it into view at large text). */}
              <button
                type="button"
                className={styles.tool}
                autoFocus
                onClick={() => {
                  noted.undo();
                  setNoted(null);
                  setUndone(true);
                }}
              >
                <Undo2 aria-hidden className="size-6" />
                <span>Undo</span>
              </button>
            </div>
          ) : (
            <div role="group" aria-labelledby="v3-how-h" className={styles.how}>
              <h3 id="v3-how-h">How was it?</h3>
              <div className={styles.answers}>
                {ANSWERS.map((a) => (
                  <button
                    key={a.s}
                    type="button"
                    data-sentiment={a.s}
                    autoFocus={undone && a.s === "good"}
                    aria-label={a.s === "good" ? "Good" : `${a.label}. Say where`}
                    onClick={() => {
                      const r = p.onHowWasIt!(a.s);
                      if (r) setNoted(r);
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )
        ) : null}

        <div className={styles.bar}>
          {p.arrived ? null : (
            <>
              {p.device && p.device.others.length ? (
                <button type="button" className={styles.tool} aria-label={`Routes are for ${p.device.label}. Switch device`} aria-expanded={asking} onClick={() => setAsking((v) => !v)}>
                  <Accessibility aria-hidden className="size-6" />
                </button>
              ) : null}
              <button type="button" className={styles.tool} aria-label={`Speaking: ${SPEAK_LABEL[p.speak]}. Change`} aria-pressed={p.speak !== "off"} onClick={p.onSpeak}>
                {p.speak !== "off" ? <Volume2 aria-hidden className="size-6" /> : <VolumeX aria-hidden className="size-6" />}
                <span aria-hidden>{SPEAK_LABEL[p.speak]}</span>
              </button>
              <button type="button" className={styles.tool} aria-label="Add a note about where you are" onClick={p.onNote}>
                <MessageSquarePlus aria-hidden className="size-6" />
                <span aria-hidden>Note</span>
              </button>
              <button type="button" className={styles.tool} data-tell={onUnknown ? "" : undefined} aria-label={onUnknown ? "Nobody has measured here. Tell us what it's like" : "Report a problem here"} onClick={p.onReport}>
                <TriangleAlert aria-hidden className="size-6" />
                <span aria-hidden>{onUnknown ? "Tell us" : "Report"}</span>
              </button>
            </>
          )}
          <button type="button" className={styles.end} data-arrived={p.arrived ? "" : undefined} onClick={p.onEnd}>
            {p.arrived ? "Done" : "End"}
          </button>
        </div>
        </div>
      </section>
    </>
  );
}

/** The street you're on, as a band, with how much of it is behind you along its foot. */
function NowBand({ placed, along, leftText, stopsLeft }: { placed: PlacedBand; along: number; leftText: string; stopsLeft?: number | null }) {
  const b = placed.band;
  const done = Math.min(100, Math.max(0, ((along - placed.from) / Math.max(1, placed.to - placed.from)) * 100));
  return (
    <div className={styles.now} data-state={b.state} data-big="">
      <span className="min-w-0 flex-[1_1_9rem]">
        <span className={styles.name}>{b.name}</span>
        {/* On a ride the stops left say it, counting down; the ride's whole length beside them would say it twice. */}
        {b.state === "ride" && stopsLeft ? null : <span className={styles.cond}>{b.condition}</span>}
      </span>
      {b.state === "ride" ? (
        <span className={styles.left}>
          <Bus aria-hidden className="mr-1 inline size-5 align-[-2px]" strokeWidth={2.4} />
          {stopsLeft === 1 ? "Get off next" : stopsLeft ? `${stopsLeft} stops` : "Ride"}
        </span>
      ) : (
        <span className={styles.left}>
          <span className="sr-only">, </span>
          <Big text={leftText} />
          <span className="sr-only"> left on this street</span>
        </span>
      )}
      <span aria-hidden className={styles.done} style={{ width: `${done}%` }} />
    </div>
  );
}

/** A band still ahead in the ribbon, with the turn that joins it to the one before. */
function AheadBand({ a, fmt, stone, turn }: { a: Ahead; fmt: (m: number) => string; stone: boolean; /** Say the turn that leads here. Off for the next street alone: the card above says it. */ turn: boolean }) {
  const b = a.placed.band;
  const J = a.join ? GLYPH[turnGlyph(a.join)] : null;
  return (
    <li className={styles.ahead2}>
      <p className={turn ? styles.join : "sr-only"}>
        {J ? <J aria-hidden className="size-5 shrink-0" strokeWidth={2.6} /> : <span aria-hidden className={styles.dot} />}
        <span className="min-w-0">
          {a.join ? `${a.join.short} in ` : "In "}
          {fmt(Math.round(a.inM / 10) * 10)}
        </span>
      </p>
      <div className={styles.band2} data-state={b.state}>
        <span className="min-w-0 flex-[1_1_8rem]">
          <span className={styles.name2}>{b.name}</span>
          <span className={styles.cond}>{b.state === "unknown" ? "Nobody has measured" : b.condition}</span>
        </span>
        {b.state === "ride" ? (
          <span className={styles.aside2}>
            <Bus aria-hidden className="mr-1 inline size-5 align-[-3px]" strokeWidth={2.4} />
            Ride
          </span>
        ) : (
          <Big text={fmt(b.m)} className={styles.aside2} />
        )}
        {stone ? <Stone state="unsure" size={64} className={styles.stone2} /> : null}
      </div>
    </li>
  );
}
