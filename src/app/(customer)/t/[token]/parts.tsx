"use client";

import Image from "next/image";
import { money } from "@/lib/menu";
import { useTable } from "./provider";

const paths = {
  plus: "M12 5v14M5 12h14",
  back: "m14.5 5-7 7 7 7",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12.5 4.5 4.5L19 7.5",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0m-1.7 4.8 4.7 4.7",
};
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
);

/** A dish photo. Cafés may host their own, which are served as they are. */
export function Photo({
  src,
  alt,
  sizes,
  eager,
}: {
  src: string;
  alt: string;
  sizes: string;
  eager?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      unoptimized={!src.startsWith("/")}
    />
  );
}

export function Stepper({
  value,
  min = 1,
  max,
  what,
  onChange,
}: {
  value: number;
  min?: number;
  max: number;
  what: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="stepper" role="group" aria-label={`How many: ${what}`}>
      <button
        type="button"
        aria-label={`One less: ${what}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        aria-label={`One more: ${what}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}

export const items = (count: number) => (count === 1 ? "1 item" : `${count} items`);

export function Total({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="total">
      <span>{label}</span>
      <strong>{money(amount)}</strong>
    </div>
  );
}

export function Offline() {
  return useTable().online ? null : (
    <p className="offline" role="status">
      We can’t reach the café right now. This will update when you’re back online.
    </p>
  );
}
