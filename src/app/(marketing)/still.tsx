import type { CSSProperties } from "react";
import boxes from "./stills.json";
import { TALL_LAYOUT } from "./tour";

/**
 * A picture of the 3D scene as one chapter begins. It opens the page until the
 * live scene is ready, and stands in for it where there is no 3D or motion is
 * reduced. Each is trimmed to what it shows; stills.json holds where that is.
 */
export default function Still({ chapter }: { chapter: number }) {
  const [x, y, width] = boxes.wide[chapter],
    [tx, ty, tallWidth] = boxes.tall[chapter];
  const place = {
    "--x": x,
    "--y": y,
    "--d": width,
    "--tx": tx,
    "--ty": ty,
    "--td": tallWidth,
  } as CSSProperties;
  return (
    <picture key={chapter}>
      <source
        media={TALL_LAYOUT}
        srcSet={`/landing/stills/tall-${chapter}.webp`}
      />
      <img
        className="still"
        src={`/landing/stills/wide-${chapter}.webp`}
        alt=""
        style={place}
        fetchPriority="high"
      />
    </picture>
  );
}
