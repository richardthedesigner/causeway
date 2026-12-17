/**
 * Glasgow Subway (DATA-56). Its timetable already arrives in the Bus Open
 * Data Service GTFS, as SPT route "SUB" with GTFS route type 0, so it used to
 * load as a tram. Trams here are level from the street, which the Subway is
 * not: most stations are stairs only. This file names the Subway's lines and
 * gives each station SPT's own account of how you get from the street to the
 * platform.
 *
 * Source: SPT, "Accessibility & mobility", spt.co.uk/subway/accessibility-mobility/,
 * read 2026-12-17. SPT lists every station's levels, stairs, escalators and
 * lifts, and says train entry is level at all of them.
 */

/** How you get from the street to the platform, from SPT's station list. */
export interface SubwayAccess {
  /** "lift": a lift reaches the platform; "escalator": escalators only, no stairs listed; "stairs": stairs on the way. */
  street: "lift" | "escalator" | "stairs";
  /** SPT's words, shortened. */
  note: string;
  source: string;
}

const SPT = "SPT Subway accessibility and mobility page, read 2026-12-17";

/** By station name as the GTFS gives it, less " SPT Subway Station". */
export const SUBWAY_STATIONS: Record<string, SubwayAccess> = {
  "Bridge Street": { street: "stairs", note: "stairs (2 flights) to the platform", source: SPT },
  "Buchanan Street": { street: "stairs", note: "stairs and an escalator to the concourse, then stairs (2 flights) to the platform", source: SPT },
  Cessnock: { street: "stairs", note: "steps from the street, then stairs (2 flights) to the platform", source: SPT },
  Cowcaddens: { street: "stairs", note: "stairs or escalators to the lower concourse, then stairs (1 flight) to the platform", source: SPT },
  Govan: { street: "lift", note: "escalators, and lifts to assist people with mobility issues", source: SPT },
  Hillhead: { street: "stairs", note: "stairs or escalators to the lower concourse, then stairs (1 flight) to the platform", source: SPT },
  Ibrox: { street: "stairs", note: "stairs (2 flights) to the platform", source: SPT },
  Kelvinbridge: { street: "stairs", note: "stairs or escalators to the lower concourse, then stairs (1 flight) to the platform", source: SPT },
  Kelvinhall: { street: "stairs", note: "stairs (2 flights) to the platform", source: SPT },
  "Kinning Park": { street: "stairs", note: "stairs (2 flights) to the platform", source: SPT },
  Partick: { street: "escalator", note: "escalators to the platform", source: SPT },
  "Shields Road": { street: "stairs", note: "stairs or an escalator to the lower concourse, then stairs (1 flight) to the platform", source: SPT },
  "St Georges Cross": { street: "stairs", note: "steps on some approaches, stairs or escalators to the lower concourse, then stairs (1 flight) to the platform", source: SPT },
  "St Enoch": { street: "lift", note: "a lift from the street at the south end and lifts to the platform, to assist people with mobility issues", source: SPT },
  "West Street": { street: "stairs", note: "stairs (2 flights) to the platform", source: SPT },
};

/** The Subway in a GTFS cut: SPT's route "SUB". */
export const isSubwayLine = (ln: { route: string; operator: string | null }) => ln.route === "SUB" && /\bSPT\b/.test(ln.operator ?? "");

/** "Ibrox SPT Subway Station" to "Ibrox". */
export const subwayStationName = (n: string) => n.replace(/\s*SPT Subway Station$/i, "");
