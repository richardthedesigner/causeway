export type StoneState = "fits" | "unsure" | "nope" | "fog";

/** Relative, like every other file the app fetches, so it also works where the app is not at the root. */
const src = (state: StoneState, x: 2 | 3) => `stone/stone-${state}@${x}x.webp`;

/** The stone's picture at `size` CSS px, for an <img>. The renders are 451 and 676 px wide. */
export const stoneImage = (state: StoneState, size: number) => ({ src: src(state, 2), srcSet: `${src(state, 2)} 451w, ${src(state, 3)} 676w`, sizes: `${size}px` });

/** Fetch a stone before it's needed. */
export function preloadStone(state: StoneState): void {
  const { src: file, srcSet, sizes } = stoneImage(state, 64);
  Object.assign(new Image(), { sizes, srcset: srcSet, src: file });
}
