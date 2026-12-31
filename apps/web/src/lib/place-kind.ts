/**
 * What kind of place a search result is, in design v3's words. The index keeps
 * "Café / 12 Causewayside, EH9 1QF": the parts are joined with commas, the
 * postcode goes (the street and the distance say where), and a list that is all
 * one kind doesn't repeat it on every row. An address keeps its postcode: it's
 * all it has.
 */
const POSTCODE = /\s*\b[A-Z]{1,2}\d[A-Z\d]?(?: ?\d[A-Z]{2})?$/;

export function placeKind(kind: string, allOneKind = false): string {
  const [what = "", ...where] = kind.split(" / ");
  if (what === "Address") return where.length ? where.join(", ") : what;
  const rest = where
    .join(", ")
    .split(", ")
    .map((w) => w.replace(POSTCODE, "").trim())
    .filter(Boolean);
  return (allOneKind && rest.length ? rest : [what, ...rest]).join(", ");
}
