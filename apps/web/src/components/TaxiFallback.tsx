"use client";
import { CarTaxiFront } from "lucide-react";
import { useEffect, useState } from "react";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { fetchCabwise, nearestRanks, type CabwiseFirm, type TaxiRanksFile } from "@/lib/taxi";

const files = new Map<string, Promise<TaxiRanksFile | null>>();
const load = (url: string) => {
  if (!files.has(url)) files.set(url, fetch(new URL(url, document.baseURI)).then((r) => (r.ok ? (r.json() as Promise<TaxiRanksFile>) : null)).catch(() => null));
  return files.get(url)!;
};

/**
 * London's "never a dead end" (DATA-43, D-097): when no route fits, a black cab from
 * the nearest open rank, and minicab firms that say they have wheelchair accessible cars.
 */
export function TaxiFallback({ url, from, leaveAt, unit }: { url: string; from: [number, number]; leaveAt: Date | null; unit: DistanceUnit }) {
  const [file, setFile] = useState<TaxiRanksFile | null>(null);
  const [firms, setFirms] = useState<CabwiseFirm[] | null>(null);
  useEffect(() => {
    void load(url).then(setFile);
  }, [url]);
  useEffect(() => {
    let stop = false;
    fetchCabwise(from)
      .then((f) => !stop && setFirms(f))
      .catch(() => !stop && setFirms([]));
    return () => {
      stop = true;
    };
  }, [from[0], from[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const ranks = nearestRanks(file, from, leaveAt ?? new Date());
  if (!ranks.length && !firms?.length) return null;
  return (
    <div className="grid gap-2 rounded-2xl border-2 border-line p-4">
      <span className="flex items-center gap-2 font-bold">
        <CarTaxiFront aria-hidden className="size-5 shrink-0" /> Take a black cab
      </span>
      <span className="text-sm text-muted">Every licensed London black cab has a ramp and takes a wheelchair.</span>
      {ranks.length ? (
        <ul className="m-0 grid list-none gap-1 p-0">
          {ranks.map((r) => {
            const h = r.hours[0];
            return (
              <li key={r.id}>
                <span className="font-bold">{r.name}</span> taxi rank, {formatDistance(r.m, unit)} from your start
                {h ? (/24 hours/i.test(h.times) && /mon\s*-\s*sun/i.test(h.days) ? ". Open all day" : r.open === null ? `. Hours: ${h.days}, ${h.times}` : `. Open ${h.times}`) : ""}.
              </li>
            );
          })}
        </ul>
      ) : null}
      {firms?.length ? (
        <span className="text-sm">
          Or book a minicab and ask for a wheelchair accessible car:{" "}
          {firms.map((f, i) => (
            <span key={f.phone}>
              {i ? ", " : ""}
              {f.name}{" "}
              <a href={`tel:${f.phone.replace(/[^\d+]/g, "")}`} className="font-bold text-accent underline">
                {f.phone}
              </a>
            </span>
          ))}
          . From TfL&apos;s Cabwise; the firms say they have these cars.
        </span>
      ) : null}
    </div>
  );
}
