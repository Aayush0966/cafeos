import { ease, sample } from "../timing";

/** Everything that has to be known to draw one moment of the page in 3D. */
export type Pose = {
  /** Seconds since the scene started, for steam, ripples and slow turns. */
  time: number;
  /** Where the middle of the scene sits on screen, and pixels per unit of the model. */
  x: number;
  y: number;
  unit: number;
  /** Camera height in degrees (90 is straight above) and the height it aims at. */
  elevation: number;
  aim: number;
  /** The table card. `tip`: 0 standing, 1 laid down as the phone. `look`: where the pointer is. */
  card: { tip: number; look: number[] } | null;
  cup: { x: number; y: number; yaw: number } | null;
  jars: { at: number[]; slide: number; poured: number } | null;
  fill: number;
  glaze: number;
  bloom: number;
  heart: number;
  /** How far the front and the back of the stream have fallen, 0 to 1. */
  stream: [front: number, back: number];
  /** Height the coffee falls from. */
  spout: number;
  jug: {
    away: number;
    lean: number;
    milk: number;
    circle: number;
    settle: number;
  } | null;
  /** The cup taken apart: how far each layer has risen. */
  layers: { espresso: number; milk: number; foam: number; beans: number };
  steam: number;
};

// Chapter, x, y, unit, elevation, aim. Positions are on the 1440 x 850 stage, or
// 390 x 720 on a phone, and landing.css lays the page out on the same two stages.
const WIDE = [
  [0, 1064, 722, 40, 17, 0.25],
  [0.08, 1064, 722, 40, 17, 0.25],
  [0.74, 1077, 268, 41.9, 90, 0.25],
  [1.2, 1077, 268, 41.9, 90, 0.25],
  [1.82, 418, 596, 150, 35, 0.6],
  [2.2, 418, 596, 150, 33, 0.6],
  [2.8, 1088, 662, 116, 21, 0.6],
  [3.2, 1088, 662, 116, 21, 0.6],
  [3.8, 270, 300, 73.2, 90, 0.25],
  [4.2, 270, 300, 73.2, 90, 0.25],
  [4.62, 390, 560, 112, 24, 0.6],
  [4.86, 390, 638, 100, 15, 0.6],
  [5.16, 390, 638, 100, 15, 0.6],
  [5.8, 420, 476, 70, 90, 0.25],
  [6.2, 420, 476, 70, 90, 0.25],
  [6.8, 1262, 706, 84, 20, 0.6],
  [7.2, 1262, 706, 84, 20, 0.6],
  [7.8, 1206, 470, 65, 90, 0.25],
  [8, 1206, 470, 65, 90, 0.25],
];
const TALL = [
  [0, 195, 688, 19.6, 17, 0.25],
  [0.08, 195, 688, 19.6, 17, 0.25],
  [0.74, 195, 381, 31.6, 90, 0.25],
  [1.2, 195, 381, 31.6, 90, 0.25],
  [1.82, 195, 262, 66, 35, 0.6],
  [2.2, 195, 262, 66, 33, 0.6],
  [2.8, 178, 672, 55, 21, 0.6],
  [3.2, 178, 672, 55, 21, 0.6],
  [3.8, 116, 152, 37.4, 90, 0.25],
  [4.2, 116, 152, 37.4, 90, 0.25],
  [4.62, 195, 270, 52, 24, 0.6],
  [4.86, 195, 326, 45, 16, 0.6],
  [5.16, 195, 326, 45, 16, 0.6],
  [5.8, 195, 220, 33.2, 90, 0.25],
  [6.2, 195, 220, 33.2, 90, 0.25],
  [6.8, 302, 300, 37, 20, 0.6],
  [7.2, 302, 300, 37, 20, 0.6],
  [7.8, 195, 146, 34, 90, 0.25],
  [8, 195, 146, 34, 90, 0.25],
];

/** The scene at chapter `u`: 0 is the opening, 8 the last table. */
export function pose(
  u: number,
  time: number,
  tall: boolean,
  look: number[] = [0, 0],
): Pose {
  const e = (from: number, to: number) => ease(u, from, to);
  const [x, y, unit, elevation, aim] = sample(u, tall ? TALL : WIDE);
  // 1 when the cup is seen from the side, 0 from straight above.
  const side = 1 - ease(elevation, 40, 90);
  const served = e(0.5, 0.86);
  const milk = u > 2.44 && u < 3.6;
  const apart = (from: number) => e(from, from + 0.16) * (1 - e(5.2, 5.5));
  return {
    time,
    x,
    y,
    unit,
    elevation,
    aim,
    // Once it has lain down, the page's own picture of the phone takes over.
    card: u < 0.93 ? { tip: e(0.1, 0.7), look } : null,
    // Served from the right, a little above the table, onto the cappuccino on the phone.
    cup:
      u > 0.48
        ? {
            x: 18 * (1 - served),
            y:
              -0.46 * (1 - e(0.66, 0.82)) +
              0.9 * Math.sin(Math.PI * e(0.62, 0.9)),
            yaw:
              -0.5 +
              u * 0.62 -
              (1 - served) * 2.4 +
              side * (0.05 * Math.sin(time * 0.42) + time * 0.02),
          }
        : null,
    jars:
      tall || u < 4.5 || u > 5.6
        ? null
        : {
            at: [5.06, 7.82],
            slide: 1 - e(4.6, 4.94) + e(5.16, 5.44),
            poured: e(4.68, 4.95),
          },
    fill:
      1 -
      e(1.24, 1.5) +
      0.62 * e(1.72, 2.02) +
      0.24 * e(2.02, 2.3) +
      0.14 * e(2.9, 3.3),
    glaze: 1 - e(1.22, 1.62) + e(1.7, 2.42),
    bloom: 1 - e(1.24, 1.44) + e(2.84, 3.05),
    heart: 1 - e(1.22, 1.42) + 0.42 * e(2.88, 3) + 0.58 * e(3, 3.42),
    stream: milk ? [e(2.83, 2.92), e(3.12, 3.26)] : [e(1.6, 1.74), e(2.2, 2.4)],
    spout: tall ? 7 : 4.9,
    jug: milk
      ? {
          away: 1 - e(2.46, 2.82) + e(3.18, 3.5),
          lean:
            0.5 +
            0.58 * e(2.74, 2.88) -
            0.62 * e(3.12, 3.26) +
            0.09 * e(2.9, 3.1) +
            0.012 * Math.sin(time * 1.3),
          milk: -0.02 - 0.16 * (1 - e(2.78, 2.85) + e(3.12, 3.22)),
          // The barista keeps a slow circle going for as long as you stay.
          circle: (time * 0.16) % 1,
          settle: 0.45 + 0.5 * e(3, 3.2),
        }
      : null,
    layers: {
      espresso: apart(4.6),
      milk: apart(4.68),
      foam: apart(4.76),
      beans: apart(4.84),
    },
    steam: side * e(2.7, 2.95) * (1 - e(4.4, 4.6) + e(6.6, 6.9)),
  };
}

/** A pose with everything in view, to prepare all of the scene's shaders at once. */
export const everything = (width: number, height: number): Pose => ({
  ...pose(3, 0, false),
  x: width / 2,
  y: height / 2,
  card: { tip: 0.5, look: [0, 0] },
  jars: { at: [4, 6], slide: 0.5, poured: 0 },
  layers: { espresso: 1, milk: 1, foam: 1, beans: 1 },
  steam: 1,
});
