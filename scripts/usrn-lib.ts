/**
 * Match OS Open USRN street lines to our walking edges (DATA-46). USRN lines run
 * down the middle of the road; pavements run beside them, a few metres out. An edge
 * takes the USRN of the nearest line within reach that runs the same way.
 */
export type XY = [number, number];
export interface UsrnLine {
  usrn: number;
  type: string | null;
  pts: XY[];
}

/** A pavement this far from the road's middle still belongs to it: half a wide road plus the footway. */
export const REACH_M = 20;
/** Lines that cross the edge rather than run beside it don't count. */
const MAX_ANGLE_DEG = 30;

function segDist(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** The nearest segment of a line to a point: distance and that segment's direction (radians, 0 to pi). */
function nearest(p: XY, pts: XY[]): { d: number; dir: number } {
  let best = { d: Infinity, dir: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const d = segDist(p, pts[i]!, pts[i + 1]!);
    if (d < best.d) best = { d, dir: dirOf(pts[i]!, pts[i + 1]!) };
  }
  return best;
}

const dirOf = (a: XY, b: XY) => {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return t < 0 ? t + Math.PI : t >= Math.PI ? t - Math.PI : t;
};
const angle = (x: number, y: number) => {
  const d = Math.abs(x - y);
  return Math.min(d, Math.PI - d);
};

/** A grid over the lines (in metres), so each edge only looks at lines near it. */
export class UsrnIndex {
  private grid = new Map<string, UsrnLine[]>();
  constructor(
    lines: UsrnLine[],
    private cell = 100,
  ) {
    for (const l of lines) {
      const seen = new Set<string>();
      for (const [x, y] of l.pts) {
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const k = `${Math.floor(x / cell) + i}:${Math.floor(y / cell) + j}`;
            if (seen.has(k)) continue;
            seen.add(k);
            (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(l);
          }
      }
    }
  }
  /** The USRN for an edge given in metres (British National Grid), or null. Samples the edge's middle and quarter points. */
  match(edge: XY[]): number | null {
    if (edge.length < 2) return null;
    const lens = edge.slice(1).map((p, i) => Math.hypot(p[0] - edge[i]![0], p[1] - edge[i]![1]));
    const total = lens.reduce((a, b) => a + b, 0);
    if (!total) return null;
    const at = (f: number): { p: XY; dir: number } => {
      let d = f * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]! || i === lens.length - 1) {
          const t = lens[i]! ? Math.min(1, d / lens[i]!) : 0;
          const a = edge[i]!,
            b = edge[i + 1]!;
          return { p: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], dir: dirOf(a, b) };
        }
        d -= lens[i]!;
      }
      return { p: edge[0]!, dir: 0 };
    };
    const votes = new Map<number, number>();
    for (const f of [0.25, 0.5, 0.75]) {
      const s = at(f);
      const near = this.grid.get(`${Math.floor(s.p[0] / this.cell)}:${Math.floor(s.p[1] / this.cell)}`) ?? [];
      let best: { usrn: number; d: number } | null = null;
      for (const l of near) {
        const n = nearest(s.p, l.pts);
        if (n.d > REACH_M || angle(n.dir, s.dir) > (MAX_ANGLE_DEG * Math.PI) / 180) continue;
        if (!best || n.d < best.d) best = { usrn: l.usrn, d: n.d };
      }
      if (best) votes.set(best.usrn, (votes.get(best.usrn) ?? 0) + 1);
    }
    // Two of three samples agree, or the only one that found a street.
    const top = [...votes].sort((a, b) => b[1] - a[1])[0];
    return top && (top[1] >= 2 || votes.size === 1) ? top[0] : null;
  }
}
