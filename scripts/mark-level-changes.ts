/**
 * DATA-36: mark LiDAR changes of level (packages/graph/src/level-change.ts) in the committed snapshots without a full rebuild.
 *   pnpm tsx scripts/mark-level-changes.ts [area...]
 * Idempotent: a marked edge's gradient is unknown, so a second run finds nothing new.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { loadSnapshot, markLevelChanges, saveSnapshot } from "@causeway/graph/node";
import { AREAS } from "./areas.js";

const ROOT = join(import.meta.dirname, "..");
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AREAS)) {
  const path = join(ROOT, "data/snapshots", `${name}.graph.json.gz`);
  if (!existsSync(path)) {
    console.log(`${name}: no snapshot yet`);
    continue;
  }
  const g = loadSnapshot(path);
  const r = markLevelChanges(g);
  if (r.marked) saveSnapshot(path, g);
  console.log(`${name}: ${r.marked} changes of level marked unknown`);
}
