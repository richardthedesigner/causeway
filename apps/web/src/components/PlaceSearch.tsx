"use client";
import { Accessibility, Ban, Building2, CircleHelp, Coffee, Hash, Home, MapPin, Navigation, Search, Signpost, Toilet, TrainFront } from "lucide-react";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { useEffect, useMemo, useState } from "react";
import { SearchBar } from "@/components/SearchBar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { Place } from "@/lib/plan-types";
import { placeKind } from "@/lib/place-kind";
import { useDesignV3 } from "@/lib/use-design-v3";
import { cn } from "@/lib/utils";
import { formatPostcode, inZones, lookupPostcode, photon, search, type Hit, type Index } from "@/lib/search";

interface Props {
  label: string;
  index: Index | null;
  /** Shown before anything is typed. */
  suggestions: Place[];
  near: { lon: number; lat: number };
  /** What live search (Photon) is biased towards, when it mustn't be `near`: never the person's own position (D-009). */
  liveNear?: { lon: number; lat: number };
  bbox: [number, number, number, number];
  cityName: string;
  excludeId?: string;
  onPick: (p: Place) => void;
  autoFocus?: boolean;
  onUseLocation?: () => void;
  /** Sits inside the search bar, after the field (who the routes are for). */
  trailing?: React.ReactNode;
  /** Shown instead of the suggestions before anything is typed (recent places). */
  emptyState?: React.ReactNode;
  onFocus?: () => void;
  /** Told whether anything is typed, so what's under the results can step aside for them (design v3's home). */
  onTyping?: (typing: boolean) => void;
  /** The device's distance unit, for the distance beside each result (D-074). */
  unit: DistanceUnit;
}

/** The line under a place's name. Design v3 joins it with commas (place-kind.ts). */
const Kind = ({ children }: { children: React.ReactNode }) => <span className="block truncate text-sm text-muted">{children}</span>;

const SHORTCUTS = ["Accessible toilets", "Step-free cafés", "Stations", "Pharmacies"];

/** The query still starts with the one earlier results came from. */
const continues = (query: string, from: string) => query.toLowerCase().startsWith(from.toLowerCase());

function Icon({ p }: { p: Place }) {
  const k = p.kind;
  const cls = "size-5 shrink-0 text-muted";
  if (/^Toilets/.test(k)) return <Toilet aria-hidden className={cls} />;
  if (/^(Station|Underground|DLR|Railway station|Tram stop|Station entrance)/.test(k)) return <TrainFront aria-hidden className={cls} />;
  if (/^(Café|Restaurant|Pub|Bar|Takeaway)/.test(k)) return <Coffee aria-hidden className={cls} />;
  if (/^Street/.test(k)) return <Signpost aria-hidden className={cls} />;
  if (/^Address/.test(k)) return <Home aria-hidden className={cls} />;
  if (/^Postcode/.test(k)) return <Hash aria-hidden className={cls} />;
  if (p.venue) return <Building2 aria-hidden className={cls} />;
  return <MapPin aria-hidden className={cls} />;
}

/**
 * Search places, streets, addresses and postcodes on the device, with live
 * Photon and postcodes.io lookups for what the bundled index misses. Category
 * questions ("accessible toilet") list the nearest matches. cmdk gives
 * arrow-key and screen reader list semantics.
 */
export { Icon as PlaceIcon };

export function PlaceSearch({ label, index, suggestions, near, liveNear, bbox, cityName, excludeId, onPick, autoFocus, onUseLocation, trailing, emptyState, onFocus, onTyping, unit }: Props) {
  const [q, setQ] = useState("");
  const v3 = useDesignV3();
  const kind = (k: string, one = false) => (v3 ? placeKind(k, one) : k);
  const [live, setLive] = useState<{ q: string; places: Place[]; outside: number } | null>(null);
  const local = useMemo(() => (index && q.trim() ? search(index, q, near) : null), [index, q, near]);
  // Live results stay up while the query still extends the one they came from, so typing doesn't blank the list between lookups.
  const query = q.trim();
  const typing = query !== "";
  useEffect(() => {
    onTyping?.(typing);
    return () => onTyping?.(false);
  }, [typing]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = live && query && continues(query, live.q) ? live : null;

  // Live lookups only when the bundled index comes up short, debounced, and only for places inside the mapped area.
  useEffect(() => {
    setLive((prev) => (prev && query && continues(query, prev.q) ? prev : null));
    if (!index || query.length < 3) return;
    const pc = formatPostcode(query);
    const needPostcode = pc && !local?.hits.some((h) => h.place.name === pc);
    const needPhoton = !pc && !local?.query.cats && (local?.hits.length ?? 0) < 5;
    if (!needPostcode && !needPhoton) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const found = needPostcode ? [await lookupPostcode(pc!, ctl.signal)].filter((p): p is Place => !!p) : await photon(query, liveNear ?? near, bbox, ctl.signal);
        const inside = found.filter((p) => inZones(index, p));
        setLive({ q: query, places: inside, outside: found.length - inside.length });
      } catch {
        /* offline or blocked: the local results stand */
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, index]); // eslint-disable-line react-hooks/exhaustive-deps

  const hits: Hit[] = (local?.hits ?? []).filter((h) => h.place.id !== excludeId);
  const liveExtra = (shown?.places ?? []).filter((p) => !hits.some((h) => h.place.name === p.name && Math.abs(h.place.lat - p.lat) < 0.0005));
  const cat = local?.query.cats;
  const what = (h: Hit) => h.place.kind.split(" / ")[0];
  const oneKind = hits.length > 1 && hits.every((h) => what(h) === what(hits[0]!));
  const accessFilter = !!local?.query.accessible;

  return (
    <Command label={label} className="gap-2" shouldFilter={false}>
      <SearchBar
        main={
          <>
            <Search aria-hidden className="size-5 shrink-0 text-muted" />
            <CommandInput placeholder={label} autoFocus={autoFocus} aria-label={label} value={q} onValueChange={setQ} onFocus={onFocus} className="min-h-12 min-w-0 flex-1 border-0 bg-transparent px-0" />
          </>
        }
        trailing={trailing}
      />
      {!q.trim() ? (
        <div className={v3 ? "grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2" : "flex flex-wrap gap-2"} aria-label="Quick searches">
          {SHORTCUTS.map((s) => (
            <button key={s} type="button" onClick={() => { setQ(s); onFocus?.(); }} className={cn("min-h-11 rounded-full border border-line px-4 text-base hover:border-ink", v3 && "justify-self-start text-left")}>
              {s}
            </button>
          ))}
        </div>
      ) : null}
      {accessFilter && cat ? (
        <p className="m-0 text-sm text-muted" aria-live="polite">
          Places mapped as wheelchair accessible in OpenStreetMap, nearest first.
          {local!.hiddenNotMapped ? ` ${local!.hiddenNotMapped} more have no or different access information.` : ""}
        </p>
      ) : null}
      <CommandList className={cn("overflow-y-auto", onTyping ? "max-h-[70dvh] [&_[cmdk-item]]:py-2.5" : "max-h-[42dvh]")}>
        {q.trim() ? (
          <CommandEmpty className="px-3 py-4 text-muted">{index ? `Nothing found in the mapped part of ${cityName}.` : "Loading places…"}</CommandEmpty>
        ) : null}
        {onUseLocation && !q.trim() ? (
          <CommandItem value="Use my location" onSelect={onUseLocation}>
            <Navigation aria-hidden className="size-5 shrink-0 text-accent" />
            <span className="font-bold">Use my location</span>
          </CommandItem>
        ) : null}
        {!q.trim() && emptyState ? emptyState : null}
        {!q.trim() && !emptyState
          ? suggestions
              .filter((p) => p.id !== excludeId)
              .map((p) => (
                <CommandItem key={p.id} value={p.id} onSelect={() => onPick(p)}>
                  <Icon p={p} />
                  <span className="min-w-0">
                    <span className="block truncate">{p.name}</span>
                    <Kind>{kind(p.kind)}</Kind>
                  </span>
                </CommandItem>
              ))
          : null}
        {hits.map((h) => (
          <CommandItem key={h.place.id} value={h.place.id} onSelect={() => onPick(h.place)}>
            <Icon p={h.place} />
            <span className={cn("min-w-0", v3 && "flex-1")}>
              <span className="block truncate">{h.place.name}</span>
              <Kind>{v3 ? kind(h.place.kind, oneKind) : `${h.place.kind} / ${formatDistance(h.metres, unit)}`}</Kind>
              {h.place.facts ? (
                <span className={cn("flex items-start gap-1 text-sm", /\bnot wheelchair\b/i.test(h.place.facts[0]!) ? "font-bold text-ink" : "text-muted")}>
                  {/\bnot wheelchair\b/i.test(h.place.facts[0]!) ? <Ban aria-hidden className="mt-0.5 size-4 shrink-0" /> : <Accessibility aria-hidden className="mt-0.5 size-4 shrink-0" />}
                  <span className="line-clamp-2">{h.place.facts[0]}</span>
                </span>
              ) : v3 && h.place.venue && !/^(Address|Street|Postcode)/.test(h.place.kind) ? (
                // Silence would read as fine: say it's a gap, as the route does.
                <span className="flex items-center gap-1 text-sm text-muted">
                  <CircleHelp aria-hidden className="size-4 shrink-0" />
                  Access not mapped
                </span>
              ) : null}
            </span>
            {/* Down the right, so distances compare at a glance. */}
            {v3 ? <span className="v3-display tabular shrink-0 self-start font-bold">{formatDistance(h.metres, unit)}</span> : null}
          </CommandItem>
        ))}
        {liveExtra.length ? (
          <CommandGroup heading={<span className="px-3 text-sm text-muted">More results, no access information</span>}>
            {liveExtra.map((p) => (
              <CommandItem key={p.id} value={p.id} onSelect={() => onPick(p)}>
                <Icon p={p} />
                <span className="min-w-0">
                  <span className="block truncate">{p.name}</span>
                  <Kind>{kind(p.kind)}</Kind>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
      {shown?.outside ? <p className="m-0 text-sm text-muted">{shown.outside === 1 ? "1 match is" : `${shown.outside} matches are`} outside the area we have routes for yet.</p> : null}
    </Command>
  );
}
