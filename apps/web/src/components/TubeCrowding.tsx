"use client";
import { Users } from "lucide-react";
import { useEffect, useState } from "react";
import { crowdAdvice, fetchLiveCrowding, type CrowdingFile, type CrowdLevel } from "@/lib/crowding";
import { ukTime } from "@/lib/leave";
import type { PlannedRoute } from "@/lib/plan-types";

/** Tube legs exist only on London's rail network, so the one file covers them. */
const FILE = "graph/london-crowding.json";
let cache: Promise<CrowdingFile | null> | null = null;
const loadFile = () => (cache ??= fetch(new URL(FILE, document.baseURI)).then((r) => (r.ok ? (r.json() as Promise<CrowdingFile>) : null)).catch(() => null));

const REFRESH_MS = 120_000;

/**
 * How busy each Tube station on the route usually is when you get there, and the
 * first leave time within the hour when it's usually quieter (DATA-40, D-096).
 * Leaving now, TfL's live reading is shown too, labelled as live.
 */
export function TubeCrowding({ legs, leaveAt, live }: { legs: PlannedRoute["tubeLegs"]; leaveAt: Date | null; live: boolean }) {
  const [file, setFile] = useState<CrowdingFile | null>(null);
  const [now, setNow] = useState<Record<string, CrowdLevel | "none" | "failed">>({});
  const key = legs.map((l) => l.naptan).join("|");
  useEffect(() => {
    if (legs.length) void loadFile().then(setFile);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setNow({});
    if (!live || !legs.length) return;
    let stop = false;
    const load = () =>
      legs.forEach((l) =>
        fetchLiveCrowding(l.naptan)
          .then((c) => !stop && setNow((n) => ({ ...n, [l.naptan]: c?.level ?? "none" })))
          .catch(() => !stop && setNow((n) => ({ ...n, [l.naptan]: "failed" }))),
      );
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [key, live]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!legs.length || !file) return null;
  const leave = leaveAt ?? new Date();
  const rows = legs.map((l) => ({ l, a: crowdAdvice(file, l.naptan, leave, l.minutesIn) })).filter((x) => x.a);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="crowd-h" className="grid min-w-0 gap-2 [overflow-wrap:anywhere]">
      <h2 id="crowd-h" className="m-0 flex items-center gap-2 text-lg font-bold">
        <Users aria-hidden className="size-5" /> How busy
      </h2>
      <ul className="m-0 grid list-none gap-2 p-0">
        {rows.map(({ l, a }) => {
          const n = now[l.naptan];
          return (
            <li key={l.naptan} className="grid gap-0.5">
              <span>
                <span className="font-bold">{l.station}</span>, {l.line}: usually {a!.level} around {ukTime(a!.at)}.
                {a!.leaveFor ? ` Usually ${a!.leaveFor.level === "quiet" ? "quiet" : "less busy"} if you leave at ${ukTime(a!.leaveFor.leave)}.` : ""}
              </span>
              {live ? (
                <span className="text-sm text-muted" aria-live="polite">
                  {n === "failed" ? "Couldn't get the live reading from TfL" : n === "none" ? "No live reading from TfL right now" : n ? `${n[0]!.toUpperCase()}${n.slice(1)} right now (live from TfL)` : "Checking how busy it is now…"}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="m-0 text-sm text-muted">TfL&apos;s counts of people in each station. Busy stations mean fuller trains and a wheelchair space that may be taken.</p>
    </section>
  );
}
