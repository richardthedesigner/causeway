"use client";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { ChevronDown } from "lucide-react";
import { GROUND, type Ground } from "@/components/MapChrome";
import { leaveLabel } from "@/lib/leave";
import { cn } from "@/lib/utils";

interface Props {
  deviceLabel: string;
  leaveAt: Date | null;
  /** Arriving by a time instead (WIN-05, D-113). */
  arriveBy?: Date | null;
  ground: Ground;
  buses: boolean;
  toiletEvery: number | null;
  unit: DistanceUnit;
  open: boolean;
  onToggle: () => void;
  /** The id of the settings list this row opens. */
  controls: string;
  /** The id this row's heading takes, so the list can be named by it. */
  headingId: string;
}

/**
 * Design v3, the home sheet (FEAT-82). "This trip" folded to one row: who you're getting around as, large,
 * and the rest of the trip in one line under it. It opens the full settings in place. Richard, 2026-12-12:
 * the home sheet was a long list with no hierarchy. "Where to?" comes first; this comes second, in one row.
 */
export function TripSummary(p: Props) {
  const leave = leaveLabel(p.leaveAt);
  const arrive = p.arriveBy ? leaveLabel(p.arriveBy) : "now";
  // Who you're getting around as is already on the button in the search bar, so the row leads with when you leave.
  const parts = [
    p.deviceLabel,
    GROUND[p.ground].long,
    p.buses ? "Buses on" : "No buses",
    p.toiletEvery === null
      ? null
      : `Toilet every ${formatDistance(p.toiletEvery, p.unit)}`,
  ].filter(Boolean);
  return (
    <h2 id={p.headingId} className="m-0 text-base">
      <button
        type="button"
        aria-expanded={p.open}
        aria-controls={p.controls}
        onClick={p.onToggle}
        className="flex min-h-16 w-full items-center gap-3 rounded-[var(--band-radius)] border-2 border-ink bg-surface px-4 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-normal text-muted [font-family:var(--font-sans)]">
            This trip
          </span>
          <span className="block text-lg leading-tight font-bold [overflow-wrap:anywhere]">
            {arrive !== "now" ? `Arrive by ${arrive}` : leave === "now" ? "Leaving now" : `Leaving ${leave}`}
          </span>
          <span className="block text-sm font-normal text-muted [font-family:var(--font-sans)]">
            {parts.join(" / ")}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-6 shrink-0 transition-transform",
            p.open && "rotate-180",
          )}
        />
      </button>
    </h2>
  );
}
