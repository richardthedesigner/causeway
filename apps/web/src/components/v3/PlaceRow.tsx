import { cn } from "@/lib/utils";
import styles from "./routeway.module.css";

const VERDICT: Record<string, { v: string; word: string }> = {
  passable: { v: "fits", word: "Fits" },
  "passable-with-unknowns": { v: "unsure", word: "Unsure" },
  "not-passable": { v: "nope", word: "Doesn't fit" },
  none: { v: "nope", word: "Doesn't fit" },
};

/** A saved or recent place on the home sheet: its verdict from here first, as a plate, as on the route (D-093). */
export function PlaceRow({ title, sub, check }: { title: string; sub: string; check?: { verdict: string; minutes: number | null } }) {
  const c = check ? (VERDICT[check.verdict] ?? VERDICT.none!) : null;
  return (
    <span className={styles.place}>
      <span className={styles.plate} data-verdict={c?.v ?? "none"}>
        {c?.word ?? "Not checked"}
      </span>
      <span className={styles.placeWords}>
        <span className={styles.placeTitle}>{title}</span>
        <span className={styles.placeSub}>{sub}</span>
      </span>
      {check?.minutes != null ? (
        <span className={cn(styles.placeMin, "tabular")}>
          {check.minutes}
          <small> min</small>
        </span>
      ) : null}
    </span>
  );
}
