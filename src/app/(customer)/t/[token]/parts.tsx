"use client";

import Image from "next/image";
import Link from "next/link";
import { useTable } from "./provider";

const paths = {
  back: "m14 6-6 6 6 6",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0m-1.5 5 4.5 4.5",
  close: "m6 6 12 12M18 6 6 18",
  less: "M7 12h10",
  more: "M7 12h10M12 7v10",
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
}: {
  name: string;
  image: string | null;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  if (!image) return <span className={`face face-named ${className}`}>{name}</span>;
  return (
    <Image
      className={`face ${className}`}
      src={image}
      alt=""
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
  return useTable().online ? null : (
    <p className="offline" role="status">
      We can’t reach the café right now. This will update when you’re back online.
    </p>
  );
}

/** A plate taking its glaze, while something is on its way. */
export const Loading = ({ label }: { label: string }) => (
  <div className="loading" role="status" aria-label={label} />
);
