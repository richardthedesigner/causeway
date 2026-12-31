"use client";
import { ArrowUpDown, CircleAlert, CircleCheck, CircleHelp, CircleX, Copy, Database, DoorOpen, Info, ListChecks, ListOrdered, MapPin, MessageSquarePlus, Mountain, Share2, Snowflake, Toilet, Trees, Undo2 } from "lucide-react";
import { entranceRef, notesForEntrance, notesForPlace, notesForStretch, type UserNote } from "@causeway/graph";
import { distanceUnit, formatDistance, needsWheelchairSpace, type DistanceUnit, type Profile } from "@causeway/profile";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BusDepartures, useNextBuses } from "@/components/BusDepartures";
import { TubeCrowding } from "@/components/TubeCrowding";
import { TaxiFallback } from "@/components/TaxiFallback";
import { leaveLabel, ukTime } from "@/lib/leave";
import { pinGaps } from "@/lib/pin-gaps";
import { timingFor, timingWords } from "@/lib/arrive-by";
import { hoursText } from "@/lib/opening-hours";
import { routeText } from "@/lib/route-text";
import { shareText } from "@/lib/share-link";
import type { toiletsAlong } from "@/lib/toilets";
import { ElevationChart } from "@/components/ElevationChart";
import { NoteList } from "@/components/NoteList";
import { SearchBar } from "@/components/SearchBar";
import { GroundPicker } from "@/components/TripSettings";
import type { Ground } from "@/components/MapChrome";
import { compareLine } from "@/lib/devices";
import type { NoteAbout } from "@/components/NoteSheet";
import { RouteStrip, VerdictPill } from "@/components/RouteStrip";
import { Button } from "@/components/ui/button";
import type { FloodHere, Place, PlannedRoute, PlanResult, RouteUnknown, WorksSummary } from "@/lib/plan-types";
import { departure, type Conditions, type LiveArea, type LiveHealthAlert, type LiveLifts } from "@/lib/use-planner";
import { areaStatus, gustStatus, healthAlertStatus } from "@/lib/area-status";
import { airItems, blockedLine, floodLine, onRouteAside } from "@/lib/on-route";
import { OnThisRoute, ReportWhatsThere } from "@/components/OnThisRoute";
import { liveFailedLine } from "@/lib/live-status";
import type { FlagReason } from "@/lib/sync";
import { cn } from "@/lib/utils";
import { AtAGlance, jumpTo, More, Section, ShortList, type Fact } from "@/components/RouteFacts";
import { useDesignV3, useJoiner } from "@/lib/use-design-v3";
import { canShare, share } from "@/lib/native";

// Design v3 (FEAT-68): fetched only once the flag is known to be on, so with it off no v3 code, face or stone is asked for.
const RouteWay = dynamic(() => import("@/components/v3/RouteWay").then((m) => m.RouteWay), { ssr: false });

interface Props {
  /** A link that opens this journey on someone else's phone, planned for their own device (WIN-04). Never the profile. */
  shareLink?: string;
  from: Place;
  to: Place;
  profile: Profile;
  conditions: Conditions;
  result: PlanResult | null;
  planning: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChangeFrom: () => void;
  onChangeTo: () => void;
  onSwap: () => void;
  /** Waiting for the phone to say where you are (FEAT-20): no route yet. */
  locating?: boolean;
  /** Design v3: when you're going (leave now, at a time, or arrive by one, D-114), opened from the arrival line. */
  when?: React.ReactNode;
  onOpenMode: () => void;
  /** Who the routes are for, and the control to change it (FEAT-21): shown under the destination. */
  who?: React.ReactNode;
  /** The device these routes were planned for, shown on the route ("For Cherry"). */
  forLabel?: string;
  /** The previous device's best time for this journey, after a switch. */
  compare?: { label: string; minutes: number | null } | null;
  /** Other saved devices that can make this journey when this one can't. */
  alternatives?: { id: string; label: string; minutes: number }[];
  onUseForTrip?: (id: string) => void;
  /** Change the ground from the route (the top-of-map chip moved into the sheet, D-036 step 8). */
  onGround?: (g: Ground) => void;
  lifts: LiveLifts;
  /** Street works on pavements in this area; null where there is no feed (Scotland for now). */
  works: WorksSummary | null;
  /** Environment Agency flood warnings over this city's paths; null where we don't check (DATA-07). */
  floods?: { here: FloodHere[]; at: string } | null;
  /** The city has SEPA's Water of Leith level (Edinburgh). */
  riverCovered?: boolean;
  /** UKHSA heat and cold alerts for the region (England, D-066). */
  healthAlert?: LiveHealthAlert;
  /** Air quality, pollen and UV, and the Water of Leith level (D-066). Area-wide; they never change a route. */
  area?: LiveArea;
  /** The city has a works feed at all. */
  worksCovered: boolean;
  /** Accessible toilets along the chosen route, from the search index. */
  toilets: ReturnType<typeof toiletsAlong> | null;
  /** Live bus departures exist for this city (TfL in London). */
  liveBuses: boolean;
  /** TfL taxi ranks for this city (London, DATA-43): the fallback when no route fits. */
  taxiRanks?: string;
  /** Cool Spaces close to the chosen route, during a heat health alert (DATA-45). */
  coolSpaces?: { name: string; m: number; facts: string[] }[] | null;
  /** Save the destination as home, work or a name (FEAT-04). */
  save?: React.ReactNode;
  onStart: () => void;
  /** Design v3: back to the search. */
  onBack: () => void;
  /** Notes on this device (separate from the graph), this device's author id, and the graph build the route came from. */
  notes: UserNote[];
  author: string;
  builtAt: string;
  /** Open the note sheet with these subjects to choose from, most likely first. */
  onAddNote: (choices: NoteAbout[]) => void;
  onDeleteNote: (id: string) => void;
  /** Say what's there on a street we lack data for (FEAT-03). */
  onReportWhatsThere?: (u: RouteUnknown) => void;
  /** Present when notes are shared: flag someone else's note. */
  onFlagNote?: (id: string, reason: FlagReason) => Promise<boolean>;
  /** A limit stretched for this journey only (never saved), and how to undo it. */
  once: { what: string[] } | null;
  onAllowOnce: (patch: Partial<Profile>, what: string[]) => void;
  onUndoOnce: () => void;
  /** Go as close as you can get instead. */
  onGoClosest: (p: Place) => void;
  /** Phones: Start sits in a bar pinned to the bottom of the screen, in reach at any sheet height. */
  pinActions?: boolean;
  /** Drop the sheet to half so the map shows a stretch (On the street). */
  onSheetHalf?: () => void;
}

const groundWord = (c: Conditions) => (c.ice ? "icy ground" : c.wet ? "wet ground" : "dry ground");

const meta = (r: PlannedRoute, unit: DistanceUnit, joiner = " / ") => {
  const s = r.summary;
  // With a train in the middle, the distance that matters is the bit you push, wheel or walk.
  const d = s.rides.length ? s.walkM : s.distanceM;
  const steep = s.worstInclinePct === null ? "slope not known" : `max ${Math.abs(s.worstInclinePct)}%`;
  return `${formatDistance(d, unit)}${joiner}${steep}`;
};

/** Design v3 says what a way has, not what it lacks: "Fewer unknowns" beside "nobody has mapped" read as a contradiction. */
const v3Title = (label: string) => (label === "Fewer unknowns" ? "More of it measured" : label);

/** What else is on the way, in a few words: rides, lifts, steps, setts. */
function extras(r: PlannedRoute, unit: DistanceUnit): string[] {
  const s = r.summary;
  return [
    s.rides.length ? s.rides.map((x) => `${x.line.replace(/ towards .*/, "")} to ${x.to}`).join(", then ") : null,
    s.movableBridges.length ? `${s.movableBridges.map((b) => b.name).join(", ")} (moving bridge)` : null,
    s.lifts ? `${s.lifts} lift${s.lifts > 1 ? "s" : ""}` : null,
    s.steps ? `${s.steps} flight${s.steps > 1 ? "s" : ""} of steps` : null,
    (s.surfaceMix["setts"] ?? 0) > 20 ? `${formatDistance(s.surfaceMix["setts"] ?? 0, unit, { precise: true })} of setts` : null,
  ].filter((x): x is string => !!x);
}

export function RoutePanel(props: Props) {
  const { from, to, profile, conditions, result, planning, selectedId, onSelect } = props;
  const unit = distanceUnit(profile);
  const dist = (m: number) => formatDistance(m, unit);
  const all: PlannedRoute[] = result?.status === "ok" ? [...result.routes, ...result.tradeoffs.flatMap((t) => (t.route ? [t.route] : []))] : [];
  const sel = all.find((r) => r.id === selectedId) ?? (result?.status === "ok" ? result.routes[0] : undefined);
  const busesLive = props.liveBuses && leaveLabel(conditions.leaveAt ?? null) === "now";
  const nextBuses = useNextBuses(sel?.busLegs ?? [], busesLive);
  // Arriving by a time (WIN-05, D-114): when to leave, for the route on show.
  const timing = result?.status === "ok" && result.timing && sel ? timingFor(result.timing, sel.summary.minutes, sel.spareS) : null;
  const timed = timing ? timingWords(timing, leaveLabel(new Date(timing.leaveAt)) === "now") : null;
  // With large text the journey, destination and ground rows fill the sheet, so a new route would open below the fold.
  // Bring the route card to the top of the list; the rows above are a scroll away (STAB-18).
  const card = useRef<HTMLElement>(null);
  const ready = result?.status === "ok";
  useEffect(() => {
    if (ready && parseFloat(getComputedStyle(document.documentElement).fontSize) >= 20) card.current?.scrollIntoView({ block: "start" });
  }, [ready, to.id]);
  // Design v3 (D-093): read after mount, as the export never knows it (design-flag.ts). Its result replaces the route card,
  // on phones and in the docked panel alike.
  const v3 = useDesignV3();
  const joiner = useJoiner();
  const v3Route = v3 && !props.locating && (result?.status === "none" || (result?.status === "ok" && !!sel));
  const { notes, author, builtAt } = props;
  const stretches = sel?.stretches ?? [];
  const unknownNames = new Set(sel?.unknowns.map((u) => u.name) ?? []);
  const stretchNotes = (name: string) => {
    const st = stretches.find((x) => x.name === name);
    return st ? notesForStretch(notes, st, builtAt) : [];
  };
  // Notes on stretches we lack data for show under "What we don't know"; the rest under "Why this way?".
  const routeNotes = stretches.filter((st) => !unknownNames.has(st.name)).flatMap((st) => notesForStretch(notes, st, builtAt));
  const titled =
    result?.status === "ok"
      ? [...result.routes.map((r) => ({ r, title: r.label, why: null as string | null })), ...result.tradeoffs.flatMap((t) => (t.route ? [{ r: t.route, title: t.label, why: t.message }] : []))]
      : [];
  const others = titled.filter((o) => o.r.id !== sel?.id);
  const selTitle = titled.find((o) => o.r.id === sel?.id);
  const tradeoffMessages = result?.status === "ok" ? result.tradeoffs.filter((t) => !t.route) : [];
  const isVenue = !!to.venue || to.id.startsWith("pin:");
  const placeNotes = notesForPlace(notes, to);
  const entrances = result?.status === "ok" ? result.entrances : [];
  const entranceNotes = entrances.flatMap((e) => notesForEntrance(notes, e.osmId));
  const peopleCount = routeNotes.length + placeNotes.length + entranceNotes.length + [...unknownNames].reduce((t, n) => t + stretchNotes(n).length, 0);

  // What a new note can be about, most likely first: the place you're going, its doors, then the streets on the way.
  const choices: NoteAbout[] = [
    ...(isVenue ? [{ target: { kind: "place" as const, ref: to.id, name: to.name }, lon: to.lon, lat: to.lat }] : []),
    ...entrances.map((e) => ({ target: { kind: "place" as const, ref: entranceRef(e.osmId), name: entranceName(e) }, lon: e.lon, lat: e.lat })),
    ...[...stretches]
      .filter((st) => st.m >= 20 && !st.name.startsWith("a path") && !st.name.startsWith("unnamed"))
      .sort((a, b) => Number(b.name === to.name) - Number(a.name === to.name) || b.m - a.m)
      .slice(0, 10)
      .map((st): NoteAbout => {
        const [lon, lat] = st.points[Math.floor(st.points.length / 2)]!;
        return { target: { kind: "way", name: st.name, osmWayIds: st.osmWayIds, edgeIds: st.edgeIds, graphBuiltAt: builtAt }, lon, lat };
      }),
  ];

  // "On this route" (D-067): the route's own list, then air quality, pollen and UV when high, which are area-wide (D-066).
  const onRouteItems = sel ? [...sel.onRoute, ...airItems(props.area?.air ?? null)] : [];
  // The route card says only what changed the route or needs doing (D-067). A TfL feed that didn't answer: lifts for every
  // route, line status and station disruptions only when the route rides a train (D-061). Then a closure this route went
  // round, as a count, and a flood warning area this route passes through. The area's counts stay under "Where this comes from".
  const liveFailed =
    props.lifts.state === "failed"
      ? liveFailedLine(true, sel?.train ? "both" : null)
      : props.lifts.state === "ok"
        ? liveFailedLine(props.lifts.liftsFailed, sel?.train ? props.lifts.missing : null)
        : null;
  const cardLines = sel ? [blockedLine(sel.onRoute), floodLine(sel.onRoute)].filter((x): x is string => !!x) : [];
  // The sentence that says why this route: the explanation for the best route, the trade-off for the others.
  const why = !sel ? null : result?.status === "ok" && sel.id === result.routes[0]?.id ? result.headline : (selTitle?.why ?? null);

  // The key facts at a glance (FEAT-23): each tile opens its section below. Word and icon say it; colour only adds.
  const fitting = entrances.filter((e) => e.verdict.passable === "yes").length;
  const worst = sel?.summary.worstInclinePct ?? null;
  const hillsAside = !sel ? "" : [worst === null ? "Steepest not known" : `Steepest ${Math.abs(worst)}%`, sel.summary.ascentM >= 1 ? `${Math.round(sel.summary.ascentM)} m up` : null].filter(Boolean).join(joiner);
  const urgent = onRouteItems.find((i) => i.group === "blocked") ? "blocked" : onRouteItems.find((i) => i.group === "slower") ? "slower" : null;
  const facts: Fact[] = !sel
    ? []
    : [
        {
          target: "sec-onroute",
          label: "On this route",
          value: onRouteAside(onRouteItems),
          icon: urgent === "blocked" ? <CircleX aria-hidden className="size-5 text-stop" /> : urgent === "slower" ? <CircleAlert aria-hidden className="size-5 text-caution" /> : <ListChecks aria-hidden className="size-5 text-muted" />,
        },
        ...(isVenue
          ? [
              {
                target: "sec-getting-in",
                label: "Getting in",
                value: entrances.length ? `${fitting} of ${entrances.length} fit` : "Not mapped",
                icon: fitting ? <CircleCheck aria-hidden className="size-5 text-ok" /> : entrances.length && entrances.every((e) => e.verdict.passable === "no") ? <CircleX aria-hidden className="size-5 text-stop" /> : <CircleHelp aria-hidden className="size-5 text-unknown" />,
              },
            ]
          : []),
        { target: "sec-hills", label: "Steepest", value: worst === null ? "Not known" : `${Math.abs(worst)}%${Math.abs(worst) > profile.maxInclineUpPct ? ", over your limit" : ""}`, icon: <Mountain aria-hidden className="size-5 text-muted" /> },
        ...(props.toilets
          ? [{ target: "sec-toilets", label: "Accessible toilets", value: props.toilets.toilets.length ? `${props.toilets.toilets.length} on the way` : "None mapped", icon: <Toilet aria-hidden className="size-5 text-muted" /> }]
          : []),
        sel.unknowns.length
          ? { target: "sec-unknowns", label: "Not known", value: `${sel.unknowns.length} place${sel.unknowns.length === 1 ? "" : "s"}`, icon: <CircleHelp aria-hidden className="size-5 text-unknown" /> }
          : { target: "sec-words", label: "Not known", value: "Nothing missing", icon: <CircleCheck aria-hidden className="size-5 text-ok" /> },
      ];

  return (
    <div className="grid grid-cols-1 gap-[min(0.75rem,12px)] [&>*]:min-w-0">
      {v3Route && result ? (
        <RouteWay
          result={result}
          route={result.status === "ok" ? (sel ?? null) : result.closest}
          to={to.name}
          title={result.status === "ok" ? v3Title(selTitle?.title ?? "") || "Best for you" : ""}
          unit={unit}
          fromId={from.id}
          toId={to.id}
          planning={planning}
          onStart={props.onStart}
          onBack={props.onBack}
          pinned={!!props.pinActions}
          onSheetHalf={props.pinActions ? props.onSheetHalf : undefined}
          when={props.when}
          arrive={result.status === "ok" && sel ? (timed ? timed.head : `Arrive about ${ukTime(new Date(departure({ leaveAt: conditions.leaveAt ?? null }).getTime() + sel.summary.minutes * 60_000))}`) : null}
          onReportWhatsThere={props.onReportWhatsThere}
          nextBuses={nextBuses}
          wheelchair={needsWheelchairSpace(profile)}
          comfortPct={profile.comfortInclinePct}
          others={others.map((o) => ({ behind: o.r.behind ?? null, id: o.r.id, title: v3Title(o.title) || "Another way", minutes: Math.round(o.r.summary.minutes), meta: meta(o.r, unit, joiner), verdict: o.r.summary.verdict, bands: o.r.streetBands ?? [], unknownM: o.r.summary.unknownM }))}
          onSelect={onSelect}
          lines={
            result.status === "ok" && sel ? (
              <>
                {liveFailed ? <p className="m-0 text-sm text-caution">{liveFailed}</p> : null}
                {cardLines.map((l) => (
                  <p key={l} className="m-0 text-sm text-muted">
                    {l}
                  </p>
                ))}
                <ArrivalHours hours={to.hours} minutes={sel.summary.minutes} leave={conditions.leaveAt ?? null} say={timed?.detail} />
                {props.compare && props.compare.label !== props.forLabel ? (
                  <p className={cn("m-0 font-bold", props.compare.minutes === null || Math.round(sel.summary.minutes) < props.compare.minutes ? "text-ok" : "text-ink")}>{compareLine(Math.round(sel.summary.minutes), props.compare)}</p>
                ) : null}
                {/* The best route's headline says what it goes round, as the note does; another way's trade-off says why it's there. */}
                {why && sel.id !== result.routes[0]?.id ? <p className="m-0">{why}</p> : null}
                {extras(sel, unit).length ? <p className="m-0 text-sm text-muted">{extras(sel, unit).join(joiner)}</p> : null}
                {result.door ? (
                  <p className="m-0 flex items-start gap-1.5 text-sm">
                    <DoorOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
                    Ends at {result.door.name ? `the ${result.door.name} entrance` : "an entrance"} that fits you ({result.door.detail}).
                  </p>
                ) : null}
                {result.gate ? (
                  <p className="m-0 flex items-start gap-1.5 text-sm">
                    <Trees aria-hidden className="mt-0.5 size-4 shrink-0" />
                    Ends at a gate into {result.gate.park}, the nearest on your way (OS Open Greenspace).
                  </p>
                ) : null}
              </>
            ) : null
          }
          gaps={pinGaps((result.status === "ok" ? sel : result.closest)?.coords, from, to, result.status === "ok" && !!(result.door || result.gate))}
          gate={result.status === "ok" && !!result.gate}
          onClosest={result.status === "none" && result.closest ? () => props.onGoClosest(closestPlace(result.closest!, to, unit)) : undefined}
          whatYouCanDo={
            result.status === "none" ? (
              <NoFit v3 unit={unit} result={result} to={to} from={from} taxiRanks={props.taxiRanks} leaveAt={conditions.leaveAt ?? null} forLabel={props.forLabel} alternatives={props.alternatives ?? []} onUseForTrip={props.onUseForTrip} onAllowOnce={props.onAllowOnce} onGoClosest={props.onGoClosest} onOpenMode={props.onOpenMode} />
            ) : null
          }
        />
      ) : null}
      {/* Journey: two rows, swap on the side. Tap either to change it. */}
      <section aria-label="Journey" className="flex items-stretch gap-1">
        <div className="grid min-w-0 flex-1">
          <button id="journey-from" type="button" onClick={props.onChangeFrom} className="flex min-h-[min(2.75rem,48px)] min-w-0 items-center gap-3 rounded-xl px-1 text-left hover:bg-surface-2">
            <span aria-hidden className="ml-1 size-3 shrink-0 rounded-full border-[3px] border-ink" />
            <span className="sr-only">Change start: </span>
            <span className="truncate">{from.name}</span>
          </button>
        </div>
        <Button variant="ghost" size="icon" onClick={props.onSwap} disabled={props.locating} aria-label="Swap start and destination" className="self-center">
          <ArrowUpDown aria-hidden className="size-6" />
        </Button>
      </section>

      {/* The same bar as search: where to, and who the routes are for (D-036). No magnifier once there's a destination. */}
      <SearchBar
        main={
          <button type="button" onClick={props.onChangeTo} className="flex min-h-[min(3rem,48px)] min-w-0 flex-1 items-center gap-2 text-left">
            <MapPin aria-hidden className="size-5 shrink-0 text-accent" strokeWidth={2.6} />
            <span className="sr-only">Change destination: </span>
            <span className="truncate text-lg font-bold">{to.name}</span>
          </button>
        }
      />
      {props.who}
      {props.onGround ? (
        <div className="-mt-1 flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-sm text-muted">{/^Couldn't check/.test(conditions.summary) ? "Couldn't check the weather, so this is worked out" : "Worked out"} for {groundWord(conditions)}.</span>
          <GroundPicker ground={conditions.ice ? "ice" : conditions.wet ? "wet" : "dry"} onGround={props.onGround} className="[&>button]:min-h-[min(2.75rem,44px)] [&>button]:px-[min(0.75rem,12px)]" />
        </div>
      ) : (
        <p className="m-0 -mt-1 px-1 text-sm text-muted">{/^Couldn't check/.test(conditions.summary) ? "Couldn't check the weather, so this is worked out" : "Worked out"} for {groundWord(conditions)}.</p>
      )}

      {props.save}

      {props.once ? (
        <div role="status" className="flex items-start gap-3 rounded-2xl border-2 border-caution bg-caution-soft p-3">
          <p className="m-0 min-w-0 flex-1 text-sm">
            <span className="font-bold">Allowing {props.once.what.join(" and ")} for this journey only.</span> Your saved limits haven&apos;t changed.
          </p>
          <Button size="md" onClick={props.onUndoOnce} className="min-h-11 shrink-0 px-3 text-sm">
            <Undo2 aria-hidden className="size-4" /> Undo
          </Button>
        </div>
      ) : null}

      {props.locating ? (
        <div className="grid justify-items-center gap-1 py-4">
          <p role="status" className="m-0 text-muted">
            Finding where you are…
          </p>
          {/* A permission prompt left unanswered waits for ever in some browsers: never a dead end. */}
          <button type="button" onClick={props.onChangeFrom} className="min-h-11 px-2 font-bold text-accent underline underline-offset-4">
            Choose where you&apos;re starting from
          </button>
        </div>
      ) : planning && !result ? (
        <p className="m-0 py-6 text-center text-muted" aria-live="polite">
          Working out routes for your limits…
        </p>
      ) : null}

      {result?.status === "none" && !v3Route ? (
        <NoFit unit={unit} result={result} to={to} from={from} taxiRanks={props.taxiRanks} leaveAt={conditions.leaveAt ?? null} forLabel={props.forLabel} alternatives={props.alternatives ?? []} onUseForTrip={props.onUseForTrip} onAllowOnce={props.onAllowOnce} onGoClosest={props.onGoClosest} onOpenMode={props.onOpenMode} />
      ) : null}

      {result?.status === "ok" && sel ? (
        <>
          {v3Route ? null : (
          <section ref={card} aria-labelledby="route-h" aria-live="polite" className="grid gap-3 rounded-[20px] border-2 border-ink p-4" data-route-card>
            <h2 id="route-h" className="sr-only">
              {selTitle?.title || "Best for you"}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <VerdictPill v={sel.summary.verdict} />
              <span className="tabular text-[28px] leading-none font-bold">{Math.round(sel.summary.minutes)} min</span>
              <span className="tabular text-sm text-muted">{meta(sel, unit)}</span>
            </div>
            {sel.summary.verdict === "passable-with-unknowns" ? (
              <p className="m-0 text-sm">
                <span className="font-bold">Unsure:</span> {sel.summary.unknownM >= 10 ? `${dist(sel.summary.unknownM)} of this route isn't fully mapped` : "part of this route isn't fully mapped"}, so we can&apos;t promise it fits.{" "}
                {sel.unknowns.length ? (
                  <button type="button" onClick={() => jumpTo("sec-unknowns")} className="min-h-6 font-bold text-accent underline underline-offset-4">
                    See what we don&apos;t know
                  </button>
                ) : null}
              </p>
            ) : null}
            <ArrivalHours hours={to.hours} minutes={sel.summary.minutes} leave={conditions.leaveAt ?? null} />
            <RouteStrip strip={sel.strip} unit={unit} />
            {props.compare && props.compare.label !== props.forLabel ? (
              <p className={cn("m-0 font-bold", props.compare.minutes === null || Math.round(sel.summary.minutes) < props.compare.minutes ? "text-ok" : "text-ink")}>{compareLine(Math.round(sel.summary.minutes), props.compare)}</p>
            ) : null}
            {why ? <p className="m-0">{why}</p> : null}
            {extras(sel, unit).length ? <p className="m-0 -mt-1 text-sm text-muted">{extras(sel, unit).join(" / ")}</p> : null}
            {result.door ? (
              <p className="m-0 flex items-start gap-1.5 text-sm">
                <DoorOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
                Ends at {result.door.name ? `the ${result.door.name} entrance` : "an entrance"} that fits you ({result.door.detail}).
              </p>
            ) : null}
            {result.gate ? (
              <p className="m-0 flex items-start gap-1.5 text-sm">
                <Trees aria-hidden className="mt-0.5 size-4 shrink-0" />
                Ends at a gate into {result.gate.park}, the nearest on your way (OS Open Greenspace).
              </p>
            ) : null}
            {liveFailed ? <p className="m-0 text-sm text-caution">{liveFailed}</p> : null}
            {cardLines.map((l) => (
              <p key={l} className="m-0 text-sm text-muted">
                {l}
              </p>
            ))}
            {planning ? <p className="m-0 text-sm text-muted">Updating…</p> : null}
          </section>
          )}

          {others.length && !v3Route ? (
            <ul aria-label="Other ways" className="m-0 grid list-none gap-2 p-0">
              {others.map((o) => (
                <li key={o.r.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(o.r.id)}
                    className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-line px-4 py-2 text-left hover:border-ink"
                  >
                    <span className="sr-only">Switch to </span>
                    <span className="tabular text-lg font-bold">{Math.round(o.r.summary.minutes)} min</span>
                    <span className="min-w-0 flex-[1_1_9rem] [overflow-wrap:anywhere]">
                      <span className="block font-bold">{o.title || "Another way"}</span>
                      <span className="tabular block text-sm text-muted">{meta(o.r, unit)}</span>
                    </span>
                    <VerdictPill v={o.r.summary.verdict} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {sel.summary.verdict !== "passable-with-unknowns" && others.some((o) => o.r.summary.verdict === "passable-with-unknowns") ? (
            <p className="m-0 flex items-start gap-2 text-sm text-muted">
              <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0" />
              Unsure means part of that way isn&apos;t fully mapped, so we can&apos;t promise it fits.
            </p>
          ) : null}
          {tradeoffMessages.map((t) => (
            <p key={t.id} className="m-0 flex items-start gap-2 text-sm text-muted">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {t.message}
            </p>
          ))}

          {(() => {
            const actions = (
              <div className="flex gap-2 [&>*]:min-h-[min(3.5rem,64px)]">
                {/* Design v3: GO, in the way's own bar at the bottom of the screen, starts the route. */}
                {v3Route ? null : (
                <Button variant="primary" size="lg" onClick={props.onStart} className="min-w-0 flex-1 rounded-2xl">
                  Start
                </Button>
                )}
                <Button size="lg" onClick={() => props.onAddNote(choices)} disabled={!choices.length} aria-label="Add a note about this route" className="w-[56px] shrink-0 rounded-2xl px-0">
                  <MessageSquarePlus aria-hidden className="size-6" />
                </Button>
                <ShareButton to={to} minutes={sel.summary.minutes} link={props.shareLink} />
              </div>
            );
            // The sheet is transformed while it snaps, so a fixed bar has to live outside it.
            return props.pinActions && !v3Route && typeof document !== "undefined"
              ? createPortal(
                  <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pt-[12px] pb-[calc(12px+env(safe-area-inset-bottom,0px))] shadow-[0_-4px_20px_rgb(0_0_0/0.08)]">{actions}</div>,
                  document.body,
                )
              : actions;
          })()}

          <AtAGlance facts={facts} />
          <div className="grid gap-4 [&>*]:min-w-0">
            <OnThisRoute id="sec-onroute" items={onRouteItems} routeId={sel.id} />
            {isVenue ? (
              <Section
                id="sec-getting-in"
                title="Getting in"
                icon={<DoorOpen aria-hidden className="size-5" />}
                aside={entrances.length ? `${fitting} of ${entrances.length} fit` : "Not mapped"}
              >
                {to.facts ? (
                  <div className="grid gap-0.5">
                    <ul className="m-0 grid list-none gap-0.5 p-0">
                      {to.facts.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                    <span className="text-sm text-muted">{to.factsSource}. Mapped by volunteers; check with the venue if it matters.</span>
                  </div>
                ) : null}
                {entrances.length ? (
                  <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 [overflow-wrap:anywhere]">
                    {entrances.map((e) => (
                      <li key={e.osmId} className="grid min-w-0 gap-0.5">
                        <span className="flex min-w-0 items-center gap-2">
                          {e.verdict.passable === "yes" ? (
                            <CircleCheck aria-hidden className="size-5 shrink-0 text-ok" />
                          ) : e.verdict.passable === "no" ? (
                            <CircleX aria-hidden className="size-5 shrink-0 text-stop" />
                          ) : (
                            <CircleHelp aria-hidden className="size-5 shrink-0 text-unknown" />
                          )}
                          <span className="min-w-0">
                            {e.name ? `${e.name}: ` : "Entrance: "}
                            {e.verdict.detail}
                            <span className="sr-only">. {e.verdict.passable === "yes" ? "Usable with your settings" : e.verdict.passable === "no" ? "Not usable with your settings" : "Not known"}</span>
                          </span>
                        </span>
                        <span className="pl-7 text-sm text-muted">
                          {formatDistance(e.distanceM, unit, { precise: true })} from the pin{joiner}{e.source}
                        </span>
                        <PeopleSay notes={notesForEntrance(notes, e.osmId)} all={notes} author={author} onDelete={props.onDeleteNote} onFlag={props.onFlagNote} className="pl-7" />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 text-muted">No entrances mapped near this point. Check with the venue before you go.</p>
                )}
                <PeopleSay notes={placeNotes} all={notes} author={author} onDelete={props.onDeleteNote} onFlag={props.onFlagNote} title="What people say about the place" />
              </Section>
            ) : null}

            <Section id="sec-words" title="Route in words" icon={<ListOrdered aria-hidden className="size-5" />} aside={`${sel.segments.length} step${sel.segments.length === 1 ? "" : "s"}`}>
              <ShortList
                key={sel.id}
                ordered
                first={5}
                noun="steps"
                className="grid gap-2 pl-6 [overflow-wrap:anywhere] marker:font-bold marker:text-muted"
                items={sel.segments.map((s, i) => (
                  <li key={i} className="pl-1">
                    {s}
                  </li>
                ))}
              />
              <CopyRouteButton text={() => routeText(from, to, sel, unit)} />
              {props.shareLink ? <ShareJourneyButton to={to} link={props.shareLink} /> : null}
            </Section>

            <Section id="sec-hills" title="Hills" icon={<Mountain aria-hidden className="size-5" />} aside={hillsAside}>
              <ElevationChart data={sel.elevation} worstPct={sel.summary.worstInclinePct} unit={unit} />
            </Section>

            <BusDepartures legs={sel.busLegs} live={busesLive} next={nextBuses} />

            <TubeCrowding legs={sel.tubeLegs ?? []} leaveAt={conditions.leaveAt ?? null} live={leaveLabel(conditions.leaveAt ?? null) === "now"} />

            {props.coolSpaces?.length ? (
              <section aria-labelledby="cool-h" className="grid min-w-0 gap-2 [overflow-wrap:anywhere]">
                <h2 id="cool-h" className="m-0 flex items-center gap-2 text-lg font-bold">
                  <Snowflake aria-hidden className="size-5" /> Places to cool down
                </h2>
                <ul className="m-0 grid list-none gap-2 p-0">
                  {props.coolSpaces.map((c) => (
                    <li key={c.name} className="grid gap-0.5">
                      <span>
                        <span className="font-bold">{c.name}</span>, {c.m < 30 ? "on the route" : `${formatDistance(c.m, unit)} off the route`}
                      </span>
                      {c.facts.length ? <span className="text-sm text-muted">{c.facts.slice(0, 5).join(". ")}.</span> : null}
                    </li>
                  ))}
                </ul>
                <p className="m-0 text-sm text-muted">Cool Spaces from the Greater London Authority: free to go in and rest during the heat alert. Details are what each venue told the GLA.</p>
              </section>
            ) : null}

            {props.toilets ? <Toilets data={props.toilets} wantM={profile.maxToiletIntervalM} unit={unit} /> : null}

            <div className="grid gap-2 [&>*]:min-w-0">
            {sel.unknowns.length ? (
              <More id="sec-unknowns" title="What we don't know" icon={<CircleHelp aria-hidden className="size-5" />} aside={`${sel.unknowns.length} place${sel.unknowns.length === 1 ? "" : "s"}`}>
                <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0">
                  {sel.unknowns.slice(0, 12).map((u) => (
                    <li key={u.name} className="grid">
                      <span>
                        {u.name} <span className="tabular text-muted">/ {u.m} m</span>
                      </span>
                      <span className="text-sm text-muted">{u.what}</span>
                      {props.onReportWhatsThere ? <ReportWhatsThere name={u.name} onReport={() => props.onReportWhatsThere!(u)} /> : null}
                      <PeopleSay notes={stretchNotes(u.name)} all={notes} author={author} onDelete={props.onDeleteNote} onFlag={props.onFlagNote} title="What people say (not checked by us)" className="mt-2" />
                    </li>
                  ))}
                </ul>
              </More>
            ) : null}

            <More title="Why this way?" icon={<Info aria-hidden className="size-5" />} aside={peopleCount ? `${peopleCount} note${peopleCount === 1 ? "" : "s"} from people` : undefined}>
              {result.notes.length ? (
                <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0">
                  {result.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-muted">Nothing else to flag on this route.</p>
              )}
              <PeopleSay notes={routeNotes} all={notes} author={author} onDelete={props.onDeleteNote} onFlag={props.onFlagNote} title="Notes from people on this route" hint="Their own experience, not checked by us. Notes nudge your routes but never rule a street in or out." />
            </More>

            <More title="Where this comes from" icon={<Database aria-hidden className="size-5" />}>
              <ul className="m-0 grid list-none gap-1 p-0 text-sm text-muted">
                <li>
                  Ground: {conditions.summary}. {conditions.source}.
                </li>
                {props.lifts.state === "ok" && !props.lifts.liftsFailed ? (
                  <li>
                    Lift status from TfL at {props.lifts.at.slice(11, 16)} UTC: {props.lifts.closed === 0 && !props.lifts.limited ? "no outages on this network" : [props.lifts.closed ? `${props.lifts.closed} platform${props.lifts.closed === 1 ? "" : "s"} closed to step-free travel, routed around` : null, props.lifts.limited ? `${props.lifts.limited} line${props.lifts.limited === 1 ? "" : "s"} step-free to some platforms only, counted as unknown` : null].filter(Boolean).join("; ")}.
                  </li>
                ) : null}
                {props.lifts.state === "ok" && props.lifts.lines.length ? (
                  <li>Line closures from TfL, routed around: {props.lifts.lines.join(" ")}</li>
                ) : props.lifts.state === "loading" ? (
                  <li>Checking lifts with TfL…</li>
                ) : null}
                {props.healthAlert && healthAlertStatus(props.healthAlert) ? <li>{healthAlertStatus(props.healthAlert)}</li> : null}
                {gustStatus(conditions.gust) ? <li>{gustStatus(conditions.gust)}</li> : null}
                {props.area
                  ? areaStatus(props.area, !!props.riverCovered).map((t) => <li key={t}>{t}</li>)
                  : null}
                {props.floods ? (
                  <li>
                    Flood warnings from the Environment Agency at {props.floods.at.slice(11, 16)} UTC: {props.floods.here.length ? props.floods.here.map((f) => `${f.name}, ${f.label}`).join("; ") : "none over these paths"}.
                  </li>
                ) : null}
                {props.works ? (
                  <li>
                    Pavement works: {props.works.closedNow + props.works.affectedNow === 0 ? "none known in this area today" : `${props.works.closedNow} closing a pavement (avoided) and ${props.works.affectedNow} on one (counted as unknown)`}. From {props.works.sources.join(" and ")}.
                  </li>
                ) : !props.worksCovered ? (
                  <li>No open roadworks feed here yet, so pavement closures aren&apos;t shown.</li>
                ) : null}
              </ul>
            </More>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/**
 * Nothing fits. Say what's in the way, then what you can do: go as close as
 * you can, or stretch a limit for this journey only. Never a dead end (D-035).
 */
type Closest = NonNullable<Extract<PlanResult, { status: "none" }>["closest"]>;

/** As near as this person can get, as somewhere to go. */
const closestPlace = (cl: Closest, to: Place, unit: DistanceUnit): Place => ({
  id: `closest:${cl.end[0].toFixed(5)},${cl.end[1].toFixed(5)}`,
  name: `${cl.name}, near ${to.name}`,
  kind: `As close as you can get: ${formatDistance(cl.leftM, unit)} short`,
  lon: cl.end[0],
  lat: cl.end[1],
});

function NoFit({ unit, result, to, from, taxiRanks, leaveAt, forLabel, alternatives, onUseForTrip, onAllowOnce, onGoClosest, onOpenMode, v3 = false }: { unit: DistanceUnit; result: Extract<PlanResult, { status: "none" }>; to: Place; from: Place; taxiRanks?: string; leaveAt: Date | null; forLabel?: string; alternatives: NonNullable<Props["alternatives"]>; onUseForTrip?: (id: string) => void; onAllowOnce: Props["onAllowOnce"]; onGoClosest: Props["onGoClosest"]; onOpenMode: () => void; v3?: boolean }) {
  const b = result.blockers;
  const dist = (m: number) => formatDistance(m, unit);
  const named = b.slice(0, 2).map((x) => `${x.detail} on ${x.name}`);
  const cl = result.closest;
  // Boxed cards today; rows with a rule between them in design v3.
  const option = cn("grid gap-1 text-left", v3 ? "border-t border-line py-3" : "rounded-2xl border-2 border-line p-4 hover:border-ink");
  return (
    <section aria-live="polite" aria-labelledby={v3 ? "nofit-what" : "nofit-h"} className="grid gap-3">
      {/* Design v3: the word, the flag and the sentence above already say it doesn't fit; what's in the way stays. */}
      {v3 ? (
        <p className="m-0">
          {named.length ? (
            <>
              In the way: <span className="font-bold">{named.join(", then ")}</span>
              {b.length > 2 ? ` and ${b.length - 2} more` : ""}. Marked on the map.
            </>
          ) : (
            <>Your start and {to.name} aren&apos;t joined up in our map data.</>
          )}
        </p>
      ) : (
      <div className="grid gap-1 rounded-[20px] bg-stop-soft p-4">
        <h2 id="nofit-h" className="m-0 flex items-center gap-2 text-lg font-bold text-stop">
          <CircleX aria-hidden className="size-6 shrink-0" /> {forLabel ? `No route for ${forLabel}` : result.message}
        </h2>
        {named.length ? (
          <p className="m-0">
            In the way: <span className="font-bold">{named.join(", then ")}</span>
            {b.length > 2 ? ` and ${b.length - 2} more` : ""}. Marked on the map.
          </p>
        ) : (
          <p className="m-0">Your start and {to.name} aren&apos;t joined up in our map data.</p>
        )}
      </div>
      )}
      <h3 id={v3 ? "nofit-what" : undefined} className={v3 ? "m-0 font-[family-name:var(--font-display)] text-lg font-bold" : "m-0 font-mono text-xs tracking-[0.08em] text-muted uppercase"}>What you can do</h3>
      {onUseForTrip
        ? alternatives.map((a) => (
            <button key={a.id} type="button" onClick={() => onUseForTrip(a.id)} className={option}>
              <span className="font-bold">
                {a.label} can do this one: {a.minutes} min
              </span>
              <span className="text-sm text-muted">Plans this journey for {a.label}. You go back to {forLabel ?? "your device"} when it ends.</span>
              <span className="font-bold text-accent">Use {a.label} for this trip</span>
            </button>
          ))
        : null}
      {cl ? (
        <button
          type="button"
          onClick={() => onGoClosest(closestPlace(cl, to, unit))}
          className={option}
        >
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold">Get as close as you can</span>
            <VerdictPill v={cl.summary.verdict} />
          </span>
          <span className="text-sm text-muted">
            {cl.name}, {dist(cl.leftM)} from {to.name}. {Math.round(cl.summary.minutes)} min.
          </span>
          {v3 ? null : <RouteStrip strip={cl.strip} unit={unit} className="my-1" />}
          <span className="font-bold text-accent">Show this route</span>
        </button>
      ) : null}
      {result.relax ? (
        <button type="button" onClick={() => onAllowOnce(result.relax!.patch, result.relax!.what)} className={option}>
          <span className="font-bold">I&apos;ll manage {result.relax.what.join(" and ")} today</span>
          <span className="text-sm text-muted">
            Plans with {result.relax.what.join(" and ")} allowed, for this journey only (about {result.relax.minutes} min). Your saved limits stay the same.
          </span>
          <span className="font-bold text-accent">Allow for this journey</span>
        </button>
      ) : null}
      {taxiRanks ? <TaxiFallback url={taxiRanks} from={[from.lon, from.lat]} leaveAt={leaveAt} unit={unit} /> : null}
      <button type="button" onClick={onOpenMode} className={option}>
        <span className="font-bold">Check your limits</span>
        <span className="text-sm text-muted">If they&apos;re stricter than you need, a change here applies to every route.</span>
      </button>
    </section>
  );
}

const entranceName = (e: { name: string | null; verdict: { detail: string } }) => (e.name ? `${e.name} entrance` : `Entrance (${e.verdict.detail})`);

/** A section you open when you want it. The summary row says what's inside, so a closed section still informs. */
function PeopleSay({
  notes,
  all,
  author,
  onDelete,
  onFlag,
  title,
  hint,
  className,
}: {
  notes: UserNote[];
  all: UserNote[];
  author: string;
  onDelete: (id: string) => void;
  onFlag?: (id: string, reason: FlagReason) => Promise<boolean>;
  title?: string;
  hint?: string;
  className?: string;
}) {
  if (!notes.length) return null;
  return (
    <div className={cn("grid gap-2", className)}>
      {title ? <h3 className="m-0 text-base font-bold">{title}</h3> : null}
      <p className="m-0 text-sm text-muted">{hint ?? "Their own experience, not checked by us."}</p>
      <NoteList notes={notes} all={all} author={author} onDelete={onDelete} onFlag={onFlag} />
    </div>
  );
}

/** The route in words, copied to paste into a message (SMALL-04). Says so, and offers the text to select if copying is blocked. */
function CopyRouteButton({ text }: { text: () => string }) {
  const [state, setState] = useState<"idle" | "copied" | string>("idle");
  const copy = async () => {
    const t = text();
    try {
      await navigator.clipboard.writeText(t);
      setState("copied");
      setTimeout(() => setState("idle"), 2500);
    } catch {
      setState(t);
    }
  };
  return (
    <div className="grid gap-2">
      <Button variant="secondary" onClick={copy} className="justify-self-start">
        <Copy aria-hidden className="size-5 shrink-0" /> Copy the route as text
      </Button>
      <p role="status" className="m-0 text-sm text-muted">
        {state === "copied" ? "Copied. Paste it into a message." : ""}
      </p>
      {state !== "idle" && state !== "copied" ? (
        <label className="grid gap-1 text-sm">
          <span>Copying isn&apos;t allowed here. Select the text instead:</span>
          <textarea readOnly value={state} rows={6} className="rounded-xl border border-line bg-surface-2 p-2 text-sm" onFocus={(e) => e.currentTarget.select()} />
        </label>
      ) : null}
    </div>
  );
}

/** Share through the phone's share sheet, or copy. True when it went somewhere. */
async function shareOrCopy(text: string, url?: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (canShare()) {
      await share(text, url);
      return "shared";
    }
  } catch (e) {
    // Cancelled by the person: nothing to do. Blocked: fall through to copying.
    if (e instanceof DOMException && e.name === "AbortError") return "shared";
  }
  try {
    await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
    return "copied";
  } catch {
    return "failed";
  }
}

/**
 * Share where you're going and when you'll arrive, with a link to the way (WIN-04).
 * Never includes the profile: someone's mobility settings are theirs alone.
 */
function ShareButton({ to, minutes, link }: { to: Place; minutes: number; link?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const eta = ukTime(new Date(Date.now() + minutes * 60_000));
    const r = await shareOrCopy(link ? shareText(to, eta) : `I'm heading to ${to.name}. I should be there about ${eta}.`, link);
    if (r === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };
  return (
    <Button size="lg" onClick={share} aria-label={copied ? "Copied your arrival time" : "Share your arrival time"} className="w-[56px] shrink-0 rounded-2xl px-0">
      <Share2 aria-hidden className="size-6 shrink-0" />
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </Button>
  );
}

/** A link to this journey for a friend or carer to open on their phone, planned for their own device (WIN-04). */
function ShareJourneyButton({ to, link }: { to: Place; link: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const r = await shareOrCopy(shareText(to, null), link);
    setState(r === "shared" ? "idle" : r);
    if (r === "copied") setTimeout(() => setState("idle"), 2500);
  };
  return (
    <div className="grid gap-2">
      <Button variant="secondary" onClick={share} className="justify-self-start">
        <Share2 aria-hidden className="size-5 shrink-0" /> Share a link to this journey
      </Button>
      <p role="status" className="m-0 text-sm text-muted">
        {state === "copied" ? "Link copied. It opens this journey for whoever has it, planned for their own needs." : "The link has the places, never your device or settings."}
      </p>
      {state === "failed" ? (
        <label className="grid gap-1 text-sm">
          <span>Copying isn&apos;t allowed here. Select the link instead:</span>
          <input readOnly value={link} className="rounded-xl border border-line bg-surface-2 p-2 text-sm" onFocus={(e) => e.currentTarget.select()} />
        </label>
      ) : null}
    </div>
  );
}

/** Accessible toilets on the way, in route order, with what matters when you get there. */
function Toilets({ data, wantM, unit }: { data: NonNullable<Props["toilets"]>; wantM: number | null; unit: DistanceUnit }) {
  const km = (m: number) => formatDistance(m, unit);
  const { toilets, longestGapM } = data;
  const v3 = useDesignV3();
  const joiner = useJoiner();
  const short = wantM !== null && longestGapM > wantM;
  return (
    <Section id="sec-toilets" title="Accessible toilets" icon={<Toilet aria-hidden className="size-5" />} aside={toilets.length ? `${toilets.length} on the way` : "None mapped"}>
      {wantM !== null ? (
        <p className={cn("m-0 text-sm", short ? "font-bold text-caution" : "text-muted")}>
          {short ? `Longest stretch without one: ${km(longestGapM)}. You asked for one every ${km(wantM)}.` : `One at least every ${km(wantM)}, as you asked.`}
        </p>
      ) : null}
      {toilets.length ? (
        <ShortList
          first={3}
          noun="toilets"
          className="grid list-none gap-2 p-0"
          items={toilets.slice(0, 12).map((t) => (
            <li key={`${t.name}${t.at}`} className="grid">
              <span>
                {t.name}
                <span className="tabular text-muted">{joiner}at {km(t.at)}</span>
              </span>
              <span className="text-sm text-muted">{[t.public ? "Public toilet" : "In a venue", t.offM > 15 ? `${km(t.offM)} off the route` : null, ...t.facts.map((f) => (v3 ? f.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : f))].filter(Boolean).join(joiner)}</span>
            </li>
          ))}
        />
      ) : (
        <p className="m-0 text-sm text-muted">No accessible toilets are mapped within about {formatDistance(80, unit)} of this route. Some won&apos;t be mapped.</p>
      )}
      <p className="m-0 text-sm text-muted">From OpenStreetMap. Mapped by volunteers; check opening times.</p>
    </Section>
  );
}

/** Whether the destination is open when you'd get there, from its mapped hours. */
function ArrivalHours({ hours, minutes, leave, say }: { hours?: string; minutes: number; leave: Date | null; /** Arriving by a time (D-114): the line about when you'd get there, in place of "Leaving …". */ say?: string | null }) {
  const start = departure({ leaveAt: leave });
  const arrive = new Date(start.getTime() + minutes * 60_000);
  const later = leaveLabel(leave) !== "now";
  const h = hoursText(hours, arrive);
  if (!h && !later && !say) return null;
  return (
    <>
      {say ? <p className="m-0 text-sm text-muted">{say}</p> : later ? <p className="m-0 text-sm text-muted">Leaving {leaveLabel(leave)}, arriving about {ukTime(arrive)}.</p> : null}
      {h ? (
        <p className={cn("m-0 text-sm", h.open === false ? "font-bold text-ink" : "text-muted")}>
          {h.open === null ? h.text : `When you arrive: ${h.text.charAt(0).toLowerCase()}${h.text.slice(1)}`}. Hours from OpenStreetMap.
        </p>
      ) : null}
    </>
  );
}
