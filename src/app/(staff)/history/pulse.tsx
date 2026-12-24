"use client";

import { useState } from "react";
import { money } from "@/lib/menu";

type Point = { label: string; value: number; tick: string };

export function Pulse({ points, title }: { points: Point[]; title: string }) {
  const peak = Math.max(...points.map(p => p.value));
  const low = Math.min(0, ...points.map(p => p.value));
  const range = Math.max(1, Math.max(0, peak) - low);
  const [selected, select] = useState(points.findIndex(p => p.value === peak));
  const current = points[selected] ?? points[0];
  return (
    <section className="pulse">
      <header>
        <h2>{title}</h2>
        <output aria-live="polite">{current.label} · <strong>{money(current.value)}</strong></output>
      </header>
      <div className="rhythm" role="group" aria-label={title}>
        {points.map(({ label, value, tick }, index) => (
          <button
            key={label}
            aria-label={label + ", " + money(value)}
            aria-pressed={index === selected}
            onFocus={() => select(index)}
            onMouseEnter={() => select(index)}
            onClick={() => select(index)}
          >
            <i
              data-negative={value < 0}
              style={{
                bottom: ((Math.min(0, value) - low) / range) * 100 + "%",
                height: (Math.abs(value) / range) * 100 + "%",
                animationDelay: index * 13 + "ms",
              }}
            />
            <small aria-hidden="true">{tick}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
