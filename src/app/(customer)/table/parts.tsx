"use client";

import Image from "next/image";
import Link from "next/link";
import { useTable } from "./provider";

/** Vegetarian and spicy. In the list only the leaf and chilli show, as on the filters above it. */
export const Marks = ({
  isVeg,
  isSpicy,
  short,
}: {
  isVeg: boolean;
  isSpicy: boolean;
  short?: boolean;
}) =>
  isVeg || isSpicy ? (
    <span className="marks">
      {isVeg && (
        <span>
          <Icon name="leaf" />
          <span className={short ? "hidden" : undefined}>Veg</span>
        </span>
      )}
      {isSpicy && (
        <span>
          <Icon name="chilli" />
          <span className={short ? "hidden" : undefined}>Spicy</span>
        </span>
      )}
    </span>
  ) : null;

const paths = {
  back: "m14 6-6 6 6 6",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0m-1.5 5 4.5 4.5",
  close: "m6 6 12 12M18 6 6 18",
  less: "M7 12h10",
  more: "M7 12h10M12 7v10",
  leaf: "M5 19c0-9 5-13.5 14-14 .5 9-4 14-11 14-1.5 0-2.5-.5-3-1M5 20c1.5-4.5 4-7.5 8-10",
  chilli: "M16 6c2 1 3 2.5 3 4.500C19 16 13 20 5 20c5-1.5 7-4 7.5-8.500C12.800 8.5 14 6.5 16 6m0 0c0-1.5.5-2.5 1.5-3",
};
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
);

/**
 * A dish, filling a round plate. Pictures cut to the plate's edge look best;
 * any other photo is cropped to a circle, and a dish without one gets its name
 * on bare clay. Cafés may host their own pictures, which are served as they are.
 */
export function Face({
  name,
  image,
  sizes,
  eager,
  className = "",
  alt = "",
}: {
  name: string;
  image: string | null;
  sizes: string;
  eager?: boolean;
  className?: string;
  /** Only where the picture isn't right beside the dish's name. */
  alt?: string;
}) {
  if (!image) return <span className={`face face-named ${className}`}>{name}</span>;
  return (
    <Image
      className={`face ${className}`}
      src={image}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      unoptimized={!image.startsWith("/")}
      draggable={false}
    />
  );
}

/** The stone itself. It is the largest thing on every screen, so it loads first. */
export const Stone = () => (
  <div className="stone">
    <Image
      src="/guest/table.webp"
      alt=""
      fill
      sizes="(max-width: 759px) 160vw, 86vw"
      loading="eager"
      fetchPriority="high"
      draggable={false}
    />
  </div>
);

export function Stepper({
  value,
  min = 0,
  max,
  less,
  more,
  onChange,
}: {
  value: number;
  min?: number;
  max: number;
  less: string;
  more: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={less}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Icon name="less" />
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        aria-label={more}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="more" />
      </button>
    </div>
  );
}

export const BackTo = ({ href, children }: { href: string; children: string }) => (
  <Link className="back" href={href}>
    <Icon name="back" />
    {children}
  </Link>
);

export function Offline() {
  const { online, retry } = useTable();
  return online ? null : (
    <div className="offline" role="status">
      <p>We can’t reach the café. Your order is saved, and this updates when you’re back.</p>
      <button type="button" onClick={retry}>
        Try now
      </button>
    </div>
  );
}

/** The menu before it is there: its shape, with nothing in it. */
export const MenuSkeleton = () => (
  <div className="visit skeleton" data-screen="menu" role="status" aria-label="Opening the menu">
    <div className="stage" aria-hidden="true">
      <Stone />
    </div>
    <div className="panel menu" aria-hidden="true">
      <div className="menu-top">
        <i className="bone bone-field" />
        <i className="bone bone-tabs" />
      </div>
      <div className="list">
        {[62, 48, 70, 54, 66, 44].map((width, i) => (
          <div key={i} className="row">
            <i className="bone thumb" />
            <span className="row-words">
              <i className="bone" style={{ width: `${width}%` }} />
              <i className="bone bone-small" style={{ width: `${width + 24}%` }} />
            </span>
            <i className="bone bone-price" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** A plate taking its glaze, while something is on its way. */
export const Loading = ({ label }: { label: string }) => (
  <div className="loading" role="status" aria-label={label} />
);

export function OrderInstructions() {
  const { demo, seat } = useTable();
  if (demo && seat === "over")
    return <Link className="quiet" href="/demo">Pick a table to order again</Link>;
  return seat === "over"
    ? "Your bill is settled. Scan the code on your table to order again."
    : "Sitting in the café? Scan the code on your table to order.";
}
