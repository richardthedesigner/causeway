"use client";
import type { Hazard, Maneuver } from "@causeway/router";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { Accessibility, ArrowUp, Bus, CornerUpLeft, CornerUpRight, Flag, MessageSquarePlus, TriangleAlert, Undo2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NoSignal } from "@/components/NoSignal";
import { RouteStrip } from "@/components/RouteStrip";
import type { PlannedRoute } from "@/lib/plan-types";
import { bandAt, bandsAhead, placeBands, splitDistance, thenManeuver, turnGlyph, wayAt, type PlacedBand } from "@/lib/nav-way";
import { SPEAK_LABEL, type SpeakMode } from "@/lib/speak";
import { Stone } from "./Stone";
import styles from "./navway.module.css";

const GLYPH = { left: CornerUpLeft, right: CornerUpRight, ahead: ArrowUp, uturn: Undo2, ride: Bus, arrive: Flag } as const;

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
}

/**
 * Turn-by-turn in design v3 (FEAT-87). Its own layout, not today's screen on
 * new tokens. Three things at a glance, top to bottom of importance:
 *
 * 1. The next turn: the distance as a large figure (the route moment's time
 *    treatment), what to do in words, and "Then" when the turn after follows
 *    close behind (Apple Maps, Google Maps). The glyph sits on the fill of
 *    the ground you turn into, so a turn into unmeasured ground looks it.
 * 2. What's coming: a hazard within 300 m, or an unmeasured stretch, drawn as
 *    the unfolded way draws it, with the stone. Before you reach it, so you
 *    can choose to stop or turn back (D-036).
 * 3. The street you're on, as a band, with what's left of it and the next
 *    street underneath. The way you saw before GO, now walked.
 *
 * End sits where GO was. Arriving is a moment of its own. Every control is
 * at the bottom (D-035). Colour never says anything alone: each band, tile
 * and card names its state in words.
 */
export function NavWay(p: NavWayProps) {
  const { route, unit } = p;
  const fmt = (m: number) => formatDistance(Math.max(0, m), unit);
  const [asking, setAsking] = useState(false);
  const placed = useMemo(() => placeBands(route.streetBands ?? [], route.nav.length), [route]);
  const way = wayAt(placed, p.along);
  const into = p.next ? bandAt(placed, p.next.at + 1) : null;
  const then = thenManeuver(route.nav.maneuvers, p.next);
  const Glyph = GLYPH[turnGlyph(p.next)];
  const ThenGlyph = then ? GLYPH[turnGlyph(then)] : null;
  const unknownAhead = p.ahead?.kind === "unknown";
  const here = p.aheadIn <= 5;
  const layout = useLayout();
  const ribbon = layout === "ribbon";
  // On ground nobody has measured: Report becomes the invitation to say what it's like (the loop, D-084).
  const onUnknown = way?.now.band.state === "unknown" || (unknownAhead && here);
  const ahead = ribbon ? bandsAhead(placed, route.nav.maneuvers, p.along) : [];
  const firstUnknown = ahead.findIndex((a) => a.placed.band.state === "unknown");
  // In the ribbon the unlit band ahead is drawn in place, so only other hazards get a card.
  const card = p.ahead && !p.arrived && !(ribbon && unknownAhead) ? p.ahead : null;

  return (
    <>
      <section aria-label={p.arrived ? "Arrived" : "Next instruction"} className={styles.top}>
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
              {p.next?.text ?? ""}
              {into?.band.state === "unknown" && turnGlyph(p.next) !== "arrive" ? <span className="sr-only"> Nobody has measured the ground there.</span> : null}
            </p>
            {then && ThenGlyph ? (
              <p className={styles.then}>
                <span>Then</span>
                <ThenGlyph aria-hidden className="size-5" strokeWidth={2.6} />
                <span>{then.type === "board" ? `the ${then.short}` : then.short}</span>
              </p>
            ) : null}
          </div>
        )}
        {card ? (
          <div className={styles.ahead} data-kind={unknownAhead ? "unknown" : "hazard"} data-here={here || p.onHazard ? "" : undefined}>
            {unknownAhead ? null : <TriangleAlert aria-hidden className="size-7 shrink-0" strokeWidth={2.4} />}
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p>
                <b>{unknownAhead ? (here ? "Nobody has measured this" : "Nobody has measured") : card.title}</b>
                {card.detail ? <span className="block text-[0.9375rem]">{card.detail[0]!.toUpperCase() + card.detail.slice(1)}</span> : null}
                <span className={styles.in}>{here ? "Here now" : `In ${fmt(p.aheadIn)}`}</span>
              </p>
            </div>
            {unknownAhead ? <Stone state="unsure" size={72} idle={!here} /> : null}
          </div>
        ) : null}
      </section>

      <section aria-label="Journey progress" className={styles.bottom} data-layout={p.arrived ? "arrived" : layout}>
        {/* Focusable so the way ahead can be scrolled from the keyboard (axe: scrollable-region-focusable). */}
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="The way ahead">
          {p.arrived ? null : way ? (
            <ol role="list" aria-label="The street you're on" className={styles.way}>
              <li>
                <NowBand placed={way.now} along={p.along} big={ribbon} leftText={fmt(Math.round((ahead[0]?.inM ?? way.leftM) / 10) * 10)} />
              </li>
              {ribbon
                ? ahead.map((a, i) => <AheadBand key={a.placed.i} a={a} fmt={fmt} stone={i === firstUnknown} />)
                : way.next ? (
                    <li className={styles.next}>
                      <span aria-hidden className={styles.chip} data-state={way.next.band.state} />
                      <span className="min-w-0">
                        Next <b>{way.next.band.name}</b> / {way.next.band.state === "unknown" ? "nobody has measured" : way.next.band.condition.toLowerCase()}
                      </span>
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
          <p className={styles.eta}>
            <span className={styles.clock}>
              <span className="sr-only">Arrive at </span>
              {p.eta}
            </span>
            <span>
              {p.minutes} min / {fmt(p.remaining)}
            </span>
          </p>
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

/** Which navigation layout to show: "ribbon" (default) or "card". `?nav=card` or `?nav=ribbon` sets it and it is remembered on this phone. A review toggle until Richard picks one (FEAT-87). */
const LAYOUT_KEY = "cw-nav-layout";
function useLayout(): "card" | "ribbon" {
  const [layout, setLayout] = useState<"card" | "ribbon">("ribbon");
  useEffect(() => {
    try {
      const asked = new URLSearchParams(location.search).get("nav");
      if (asked === "ribbon" || asked === "card") localStorage.setItem(LAYOUT_KEY, asked);
      setLayout(localStorage.getItem(LAYOUT_KEY) === "card" ? "card" : "ribbon");
    } catch {
      setLayout("ribbon");
    }
  }, []);
  return layout;
}

/** The street you're on, as a band, with how much of it is behind you along its foot. */
function NowBand({ placed, along, big, leftText }: { placed: PlacedBand; along: number; big: boolean; leftText: string }) {
  const b = placed.band;
  const done = Math.min(100, Math.max(0, ((along - placed.from) / Math.max(1, placed.to - placed.from)) * 100));
  return (
    <div className={styles.now} data-state={b.state} data-big={big ? "" : undefined}>
      <span className="min-w-0 flex-[1_1_9rem]">
        <span className={styles.name}>{b.name}</span>
        <span className={styles.cond}>{b.condition}</span>
      </span>
      {b.state === "ride" ? (
        <span className={styles.left}>
          <Bus aria-hidden className="mr-1 inline size-5 align-[-2px]" strokeWidth={2.4} />
          Ride
        </span>
      ) : big ? (
        <span className={styles.left}>
          <span className="sr-only">, </span>
          <Big text={leftText} />
          <span className="sr-only"> left on this street</span>
        </span>
      ) : (
        <span className="sr-only">, about {leftText} left on this street</span>
      )}
      <span aria-hidden className={styles.done} style={{ width: `${done}%` }} />
    </div>
  );
}

/** A band still ahead in the ribbon, with the turn that joins it to the one before. */
function AheadBand({ a, fmt, stone }: { a: ReturnType<typeof bandsAhead>[number]; fmt: (m: number) => string; stone: boolean }) {
  const b = a.placed.band;
  const J = a.join ? GLYPH[turnGlyph(a.join)] : null;
  return (
    <li className={styles.ahead2}>
      <p className={styles.join}>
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
