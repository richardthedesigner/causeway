/** What OSM says about each bus stop (shelter, seat, kerb), by stop id. */
export type StopFacts = Record<string, unknown>;

/** The facts already in a built bus.json, for a week when OSM can't be downloaded. */
export const keepFacts = (built: { stops: Record<string, { facts?: unknown }> }): StopFacts =>
  Object.fromEntries(Object.entries(built.stops).flatMap(([id, s]) => (s.facts ? [[id, s.facts]] : [])));
