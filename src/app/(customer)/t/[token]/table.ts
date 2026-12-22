// Where everything sits on the table. The page is drawn from above, so all
// lengths are shares of one unit, the CSS length `--u`, and the stylesheet
// turns them into pixels. That way the table is in place before any script runs.

/** Narrow or upright screens, where the table is above the words. Same as in guest.css. */
export const COMPACT = "(max-width: 759px), (max-aspect-ratio: 21/20)";
export const isCompact = () => matchMedia(COMPACT).matches;
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How wide a plate is before it is scaled, in `--u`. */
const PLATE = 0.58;
/** More plates than this stay off the table; the list beside it has them all. */
export const MAX_PLATES = 30;

type Layout = "wide" | "compact";
type Seat = { angle: number; radius: number; scale: number; opacity: number };

/** Around the rim on the first screen, in the order the places are filled. */
const RIM: Record<Layout, number[]> = {
  wide: [0, 180, 34, -34, 146, 214, -64, 116, 64, 244],
  compact: [-90, -123, 57, -57, 90, 123],
};
/** How far round the table a dish is from the chosen one, by how many places. */
const ARC: Record<Layout, number[]> = {
  wide: [0, 49, 88, 122],
  compact: [0, 62, 118, 140],
};

/** Up to ten dishes for the first screen: the first of each section, then the second. */
export function pickRim(
  dishes: { section: string; image: string | null; isAvailable: boolean }[],
) {
  const seen: Record<string, number> = {};
  return dishes
    .map(({ section, image, isAvailable }, index) => {
      const round = (seen[section] ??= 0);
      seen[section]++;
      return { index, rank: round + (image && isAvailable ? 0 : dishes.length) };
    })
    .sort((a, b) => a.rank - b.rank)
    .slice(0, RIM.wide.length)
    .map(({ index }) => index);
}

/** Places between two dishes, going the short way round. */
export function apart(index: number, chosen: number, count: number) {
  const steps = index - chosen;
  return steps > count / 2 ? steps - count : steps < -count / 2 ? steps + count : steps;
}

function onRim(layout: Layout, place: number, index: number): Seat {
  const angle = RIM[layout][place];
  if (angle === undefined)
    return { angle: ((index * 47) % 360) - 180, radius: 0.3, scale: 0.2, opacity: 0 };
  if (layout === "compact") return { angle, radius: 0.385, scale: 0.52, opacity: 1 };
  return { angle, radius: 0.395, scale: angle % 180 ? 0.42 : 0.48, opacity: 1 };
}

function onMenu(layout: Layout, steps: number): Seat {
  const away = Math.abs(steps);
  const turn = Math.sign(steps) * ARC[layout][Math.min(away, 3)];
  const compact = layout === "compact";
  return {
    angle: compact ? 90 - turn : turn,
    radius: away ? (compact ? 0.36 : 0.385) : compact ? 0.268 : 0.287,
    scale: away ? (compact ? 0.5 : 0.47) : compact ? 1.06 : 1,
    opacity: away > 3 ? 0 : 1,
  };
}

const NAMES = { wide: "w", compact: "c" };

/** One dish's place around the table, for both layouts at once. */
export function seat(screen: string, place: number, index: number, steps: number) {
  const style: Record<string, string | number> = {};
  for (const layout of ["wide", "compact"] as const) {
    const { angle, radius, scale, opacity } =
      screen === "welcome" ? onRim(layout, place, index) : onMenu(layout, steps);
    const shown = screen === "welcome" || screen === "menu";
    style[`--${NAMES[layout]}a`] = `${angle}deg`;
    style[`--${NAMES[layout]}r`] = radius;
    style[`--${NAMES[layout]}s`] = shown ? scale : 0.2;
    style[`--${NAMES[layout]}o`] = shown ? opacity : 0;
  }
  return style;
}

type Area = { x: number; y: number; w: number; h: number; max: number };
/** Where chosen plates go, by the area's middle. `y` is from the table's middle when wide. */
const AREAS: Record<Layout, { corner: Area; whole: Area }> = {
  wide: {
    corner: { x: 0.22, y: 0.03, w: 0.37, h: 0.4, max: 0.2 },
    whole: { x: 0.51, y: 0, w: 0.93, h: 0.88, max: 0.62 },
  },
  compact: {
    // Above the screen: there is no room beside the chosen dish on a phone.
    corner: { x: 0, y: -0.3, w: 0.4, h: 0.2, max: 0.2 },
    whole: { x: 0, y: 0.44, w: 0.9, h: 0.78, max: 0.66 },
  },
};

/** Lays plates out in offset rows, as large as they will go. */
function lay(count: number, { x, y, w, h, max }: Area) {
  let size = 0;
  let rows = 1;
  for (let tried = 1; tried <= count; tried++) {
    const across = Math.ceil(count / tried) + (tried > 1 ? 0.3 : 0);
    const fits = Math.min(w / across, h / (1 + (tried - 1) * 0.94), max);
    if (fits > size) [size, rows] = [fits, tried];
  }
  const columns = Math.ceil(count / rows);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const nudge = rows > 1 ? (row % 2 ? 0.15 : -0.15) : 0;
    return {
      x: x + ((i % columns) - (inRow - 1) / 2 + nudge) * size,
      y: y + (row - (rows - 1) / 2) * size * 0.94,
      scale: (size * 0.92) / PLATE,
    };
  });
}

/** A place on the table for each chosen plate, for both layouts at once. */
export function layPlates(count: number, screen: string) {
  const where = screen === "menu" ? "corner" : "whole";
  const wide = lay(count, AREAS.wide[where]);
  const compact = lay(count, AREAS.compact[where]);
  return wide.map((spot, i) => ({
    "--wx": spot.x,
    "--wy": spot.y,
    "--ws": spot.scale,
    "--cx": compact[i].x,
    "--cy": compact[i].y,
    "--cs": compact[i].scale,
  }));
}

/** The top of the plates in the corner, so the table's name can sit above them. */
export function cornerTop(count: number) {
  const [first] = lay(Math.min(count, MAX_PLATES), AREAS.wide.corner);
  return first ? first.y - (first.scale * PLATE) / 2 : 0.05;
}
