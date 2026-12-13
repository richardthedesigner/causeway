/**
 * Design v3 (FEAT-74): a street band in the list lights its stretch on the map.
 * The list and the map are far apart in the page, so they meet here: a band
 * says which edges it covers when it is focused, hovered or pressed, and the
 * map listens. `null` puts the light out.
 */
type Listener = (edgeIds: readonly number[] | null) => void;
const listeners = new Set<Listener>();

export function lightBand(edgeIds: readonly number[] | null): void {
  for (const l of listeners) l(edgeIds);
}

export function onLightBand(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
