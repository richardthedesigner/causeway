"use client";
import { hazardText, Navigator, onRoadAt, secondsLeft, type Progress } from "@causeway/router";
import { Accessibility, AlertTriangle, ArrowUp, CornerUpLeft, CornerUpRight, Flag, MessageSquarePlus, TrainFront, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { ukTime } from "@/lib/leave";
import { useEffect, useRef, useState } from "react";
import { formatDistance } from "@causeway/profile";
import { RouteStrip } from "@/components/RouteStrip";
import { Button } from "@/components/ui/button";
import type { PlannedRoute } from "@/lib/plan-types";
import { NoSignal } from "@/components/NoSignal";
import { useOnline } from "@/lib/use-online";
import { NavWay, type NavWayProps } from "@/components/v3/NavWay";
import { type Follow, navFollow } from "@/lib/nav-camera";
import { loadSpeak, saveSpeak, shouldSpeak, SPEAK_LABEL, SPEAK_NEXT, type SpeakMode } from "@/lib/speak";
import { buzz, canLocate, isNative, sayNatively, showOnLockScreen, startGuidance, turnSymbol, watchPosition } from "@/lib/native";


export interface Me {
  lon: number;
  lat: number;
  accuracyM: number;
  heading: number | null;
  /** v3 only (FEAT-94): which way the map faces and how far ahead it shows. */
  follow?: Follow;
}

interface Props {
  route: PlannedRoute;
  speedMps: number;
  /** Road speed for a road-legal scooter, used on road stretches (route.nav.roads). */
  roadSpeedMps?: number;
  onEnd: () => void;
  onOffRoute: (me: Me) => void;
  onPosition: (me: Me | null) => void;
  onReport: (me: Me | null) => void;
  /** Add a note about the stretch you're on. */
  onNote: (me: Me | null) => void;
  /** Called at the end of a live journey with the person's moving speed, to calibrate their ETA. */
  onPace: (observedMps: number) => void;
  /** Who this route is for, and the other saved devices. Switching mid-journey asks first (D-036 step 7). */
  device?: { label: string; others: { id: string; label: string }[]; onSwitch: (id: string) => void };
  /** Design v3 (FEAT-87): its own layout. Read after mount by the page. */
  v3?: boolean;
  /** "How was it?" on v3's arrival (FEAT-93). */
  onHowWasIt?: NavWayProps["onHowWasIt"];
  /** Where the journey ends, for v3's arrival. */
  to?: string;
}

/** How far ahead the "coming up" card looks: far enough to choose to stop or turn back. */
const AHEAD_M = 300;

/**
 * Turn-by-turn. The next instruction on top, what's coming up under it
 * (before you reach it, not at it), and the route strip with you on it at
 * the bottom. Live location where the device allows it; otherwise a preview
 * that moves along the route. Instructions are also in a live region for
 * screen readers; speech is opt-in so it never talks over one, and can be
 * hazards only (SMALL-03).
 */
export function NavView({ route, speedMps, roadSpeedMps, onEnd, onOffRoute, onPosition, onReport, onNote, onPace, device, v3 = false, to, onHowWasIt }: Props) {
  const online = useOnline();
  const unit = route.nav.unit ?? "kmh";
  const fmt = (m: number) => formatDistance(Math.max(0, m), unit);
  const [asking, setAsking] = useState(false);
  const nav = useRef(new Navigator(route.nav));
  const [p, setP] = useState<Progress | null>(null);
  const [mode, setMode] = useState<"locating" | "live" | "preview">("locating");
  const [speak, setSpeakState] = useState<SpeakMode>(loadSpeak);
  const setSpeak = (m: SpeakMode) => {
    setSpeakState(m);
    saveSpeak(m);
  };
  const [said, setSaid] = useState<string>("");
  const me = useRef<Me | null>(null);
  const offSent = useRef(false);
  // Moving time and distance, live fixes only (a preview teaches us nothing about the person).
  const pace = useRef({ lastT: 0, lastAlong: 0, movingS: 0, movedM: 0, reported: false });

  // Worked out again on the way (new weather, a lift out): carry on from where you are, not from the start (STAB-40).
  useEffect(() => {
    if (nav.current.plan === route.nav) return;
    const next = new Navigator(route.nav);
    nav.current = me.current ? next.resume(nav.current, me.current.lon, me.current.lat, me.current.accuracyM) : next;
    offSent.current = false;
  }, [route]);

  const feed = (m: Me) => {
    me.current = m;
    const pr = nav.current.update(m.lon, m.lat, m.accuracyM);
    onPosition(v3 && !pr.arrived ? { ...m, follow: navFollow(route.nav, pr.along, pr.distanceToNext) } : m);
    setP(pr);
    if (mode === "live") {
      const now = Date.now(), pc = pace.current;
      const dt = (now - pc.lastT) / 1000, dd = pr.along - pc.lastAlong;
      // Count only intervals where they were actually moving (not waiting at a crossing or for a lift),
      // and not on a road stretch: a road scooter's pace there is its road speed, not its pavement pace.
      if (pc.lastT && dt > 0 && dt < 30 && dd > 0.5 && dd / dt < 3 && !onRoadAt(route.nav, pc.lastAlong + dd / 2)) {
        pc.movingS += dt;
        pc.movedM += dd;
      }
      pc.lastT = now;
      pc.lastAlong = pr.along;
      if (pr.arrived) reportPace();
    }
    if (pr.announce) {
      setSaid(pr.announce);
      // In the iOS app the voice goes through iOS, so it carries on with the screen locked (FEAT-109).
      if (shouldSpeak(speak, pr.announceKind) && !sayNatively(pr.announce) && "speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(pr.announce);
        u.lang = "en-GB";
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      }
      buzz(!!pr.hazard);
    }
    if (pr.offRoute && !offSent.current && mode === "live") {
      offSent.current = true;
      onOffRoute(m);
    }
  };
  const reportPace = () => {
    const pc = pace.current;
    if (!pc.reported && pc.movedM >= 300 && pc.movingS > 0) {
      pc.reported = true;
      onPace(pc.movedM / pc.movingS);
    }
  };
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const arrivedRef = useRef(false);

  // Live location.
  useEffect(() => {
    if (mode === "preview") return;
    if (!canLocate()) {
      setMode("preview");
      return;
    }
    const ok = (pos: { coords: { longitude: number; latitude: number; accuracy: number; heading: number | null } }) => {
      setMode("live");
      feedRef.current({ lon: pos.coords.longitude, lat: pos.coords.latitude, accuracyM: pos.coords.accuracy, heading: pos.coords.heading ?? null });
    };
    const fail = () => setMode((m) => (m === "locating" ? "preview" : m));
    // The iOS app keeps following you with the screen locked, and shows the journey there (FEAT-109).
    if (isNative()) {
      const stop = startGuidance(to ?? "your destination", ok, fail);
      return () => stop(arrivedRef.current);
    }
    return watchPosition(ok, fail, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15_000 });
    // Only going to or from the preview restarts it: the first fix (locating to live) keeps the same watch,
    // so the lock screen's journey isn't taken down and put back.
  }, [mode === "preview"]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preview: move along the route at four times the user's speed.
  useEffect(() => {
    if (mode !== "preview") return;
    const { coords, cum, length } = route.nav;
    let d = nav.current.at;
    const t = setInterval(() => {
      d = Math.min(length, d + speedMps * 4 * 0.5);
      let i = 0;
      while (i < cum.length - 2 && cum[i + 1]! < d) i++;
      const f = (d - cum[i]!) / Math.max(1e-6, cum[i + 1]! - cum[i]!);
      const a = coords[i]!,
        b = coords[i + 1] ?? a;
      feedRef.current({ lon: a[0] + (b[0] - a[0]) * f, lat: a[1] + (b[1] - a[1]) * f, accuracyM: 5, heading: null });
      if (d >= length) clearInterval(t);
    }, 500);
    return () => clearInterval(t);
  }, [mode, route, speedMps]);

  useEffect(() => () => onPosition(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const next = p?.next ?? route.nav.maneuvers[1] ?? null;
  const along = p?.along ?? 0;
  const remaining = Math.max(0, route.nav.length - along);
  const minutes = Math.max(1, Math.round(secondsLeft(route.nav, along, speedMps, roadSpeedMps) / 60));
  const eta = ukTime(new Date(Date.now() + minutes * 60_000));
  const ahead = route.nav.hazards.find((h) => h.at + h.length > along && h.at - along <= AHEAD_M) ?? null;
  const aheadIn = ahead ? Math.max(0, Math.round((ahead.at - along) / 10) * 10) : 0;
  // The lock screen and Dynamic Island in the iOS app (FEAT-109): only what changes on screen is sent.
  const lockDistance = p ? fmt(p.distanceToNext) : "";
  const lockHazard = ahead ? `${hazardText(ahead)}${aheadIn > 5 ? `, in ${fmt(aheadIn)}` : ", here now"}` : undefined;
  const arrived = !!p?.arrived;
  arrivedRef.current = arrived;
  useEffect(() => {
    if (mode !== "live") return;
    showOnLockScreen({ instruction: next?.text ?? "", distance: lockDistance, symbol: turnSymbol(next), hazard: lockHazard, remaining: fmt(remaining), eta, arrived });
  }, [mode, next?.text, lockDistance, lockHazard, fmt(remaining), eta, arrived]); // eslint-disable-line react-hooks/exhaustive-deps
  const Icon = !next ? Flag : next.type === "board" || next.type === "alight" || next.type === "change" ? TrainFront : /left/i.test(next.short) ? CornerUpLeft : /right/i.test(next.short) ? CornerUpRight : next.type === "arrive" ? Flag : ArrowUp;

  if (v3)
    return (
      <>
        <p className="sr-only" aria-live="assertive">
          {said}
        </p>
        <NavWay
          route={route}
          unit={unit}
          to={to}
          along={along}
          toNext={p ? p.distanceToNext : (next?.at ?? 0)}
          next={next}
          arrived={!!p?.arrived}
          offRoute={!!p?.offRoute}
          onHazard={!!p?.hazard}
          ahead={ahead}
          aheadIn={aheadIn}
          stopsLeft={p?.stopsLeft ?? null}
          eta={eta}
          minutes={minutes}
          remaining={remaining}
          mode={mode}
          online={online}
          speak={speak}
          onSpeak={() => setSpeak(SPEAK_NEXT[speak])}
          onNote={() => onNote(me.current)}
          onReport={() => onReport(me.current)}
          onEnd={() => {
            reportPace();
            onEnd();
          }}
          device={device}
          onHowWasIt={onHowWasIt}
        />
      </>
    );

  return (
    <>
      <p className="sr-only" aria-live="assertive">
        {said}
      </p>
      {/* Top and bottom each get at most half the screen and scroll past that, so neither hides the other under large text (STAB-12). */}
      <section aria-label="Next instruction" className="absolute inset-x-2 top-[calc(0.5rem+env(safe-area-inset-top,0px))] z-30 grid max-h-[calc(50dvh-1rem-env(safe-area-inset-top,0px))] grid-cols-1 gap-2 overflow-y-auto md:left-4 md:w-[440px]">
        <div className="flex items-center gap-[12px] rounded-[var(--radius)] bg-nav p-[16px] text-nav-ink shadow-[0_8px_30px_rgb(0_0_0/0.3)]">
          {p?.arrived ? (
            <p className="m-0 flex items-center gap-3 text-2xl font-bold">
              <Flag aria-hidden className="size-10" /> You&apos;ve arrived
            </p>
          ) : p?.offRoute ? (
            <p className="m-0 text-xl font-bold">Off the route. Working out a new one…</p>
          ) : (
            <>
              <Icon aria-hidden className="size-[48px] shrink-0" strokeWidth={2.4} />
              <div className="min-w-0">
                <p className="tabular m-0 text-[32px] leading-none font-bold">{fmt(p ? p.distanceToNext : (next?.at ?? 0))}</p>
                <p className="m-0 mt-1 text-lg leading-snug [overflow-wrap:break-word]">{next?.text ?? ""}</p>
              </div>
            </>
          )}
        </div>
        {ahead && !p?.arrived ? (
          <div className={`flex items-start gap-3 rounded-2xl border-2 border-caution p-3 shadow-md ${p?.hazard ? "bg-caution text-surface" : "bg-caution-soft text-ink"}`}>
            <TriangleAlert aria-hidden className={`mt-0.5 size-6 shrink-0 ${p?.hazard ? "" : "text-caution"}`} />
            <p className="m-0 min-w-0 [overflow-wrap:break-word]">
              <span className="block font-bold">{hazardText(ahead)}</span>
              <span className="text-sm">{aheadIn > 5 ? `In ${fmt(aheadIn)}` : "Here now"}</span>
            </p>
          </div>
        ) : null}
      </section>

      <section aria-label="Journey progress" className="absolute inset-x-0 bottom-0 z-30 grid max-h-[50dvh] grid-cols-1 gap-3 overflow-y-auto rounded-t-[var(--radius)] border-t border-line bg-surface px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_40px_rgb(0_0_0/0.18)] md:bottom-4 md:left-4 md:w-[440px] md:rounded-[var(--radius)] md:border">
        <RouteStrip strip={route.strip} along={along} unit={unit} />
        {!online ? <NoSignal compact /> : null}
        {mode !== "live" ? (
          <p className="m-0 text-sm text-muted">{mode === "locating" ? "Finding your location…" : "Preview: moving along the route for you. Live location isn't available here."}</p>
        ) : null}
        {asking && device ? (
          <div role="group" aria-labelledby="switch-h" className="grid gap-2 rounded-2xl border-2 border-ink p-3">
            <p id="switch-h" className="m-0 font-bold">
              Switch device mid-journey?
            </p>
            <p className="m-0 text-sm text-muted">The rest of the route will be re-planned from here for the device you pick.</p>
            {device.others.map((o) => (
              <Button
                key={o.id}
                variant="primary"
                className="rounded-2xl"
                onClick={() => {
                  setAsking(false);
                  device.onSwitch(o.id);
                }}
              >
                Switch to {o.label}
              </Button>
            ))}
            <Button className="rounded-2xl" onClick={() => setAsking(false)} autoFocus>
              Keep {device.label}
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          {device && device.others.length ? (
            <Button
              size="icon"
              aria-label={`Routes are for ${device.label}. Switch device`}
              aria-expanded={asking}
              onClick={() => setAsking((v) => !v)}
              className="size-[56px] shrink-0 rounded-2xl"
            >
              <Accessibility aria-hidden className="size-6" />
            </Button>
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="tabular m-0 text-[28px] leading-none font-bold">
              <span className="sr-only">Arrive at </span>
              {eta}
            </p>
            <p className="tabular m-0 mt-1 text-sm text-muted">
              {/* Two lines at most at 200% text, so End stays in view. */}
              <span className="whitespace-nowrap">{minutes} min</span> <span className="whitespace-nowrap">/ {fmt(remaining)}</span>
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => {
              reportPace();
              onEnd();
            }}
            className="ml-auto rounded-2xl border-stop bg-stop px-[32px] text-stop-ink hover:brightness-110"
          >
            End
          </Button>
        </div>
        {/* Three across, or fewer when large text needs the room (STAB-12). */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-2">
          <Button onClick={() => setSpeak(SPEAK_NEXT[speak])} aria-label={`Speaking: ${SPEAK_LABEL[speak]}. Change`} className={speak !== "off" ? "rounded-2xl border-ink bg-ink px-2 text-surface" : "rounded-2xl px-2"}>
            {speak !== "off" ? <Volume2 aria-hidden className="size-5 shrink-0" /> : <VolumeX aria-hidden className="size-5 shrink-0" />} {SPEAK_LABEL[speak]}
          </Button>
          <Button onClick={() => onNote(me.current)} aria-label="Add a note about where you are" className="rounded-2xl px-2">
            <MessageSquarePlus aria-hidden className="size-5 shrink-0" /> Note
          </Button>
          <Button onClick={() => onReport(me.current)} aria-label="Report a problem here" className="rounded-2xl px-2">
            <AlertTriangle aria-hidden className="size-5 shrink-0" /> Report
          </Button>
        </div>
      </section>
    </>
  );
}
