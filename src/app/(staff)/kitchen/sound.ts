"use client";

import { useSyncExternalStore } from "react";

const NAME = "cafeos:bell";
const listeners = new Set<() => void>();
let audio: AudioContext | undefined;
/** Browsers stay silent until someone has touched the page, so it starts off each time. */
let on = false;

const get = () => on;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  // Someone who had it on gets it back with their first tap.
  const again = () => {
    if (!on && remembered()) set(true);
  };
  window.addEventListener("pointerdown", again, { once: true });
  return () => {
    listeners.delete(listener);
    window.removeEventListener("pointerdown", again);
  };
};
function remembered() {
  try {
    return localStorage.getItem(NAME) === "on";
  } catch {
    return false;
  }
}
function set(next: boolean) {
  on = next;
  if (on) {
    audio ??= new AudioContext();
    audio.resume();
  }
  listeners.forEach((listener) => listener());
}

export function useSound() {
  const sound = useSyncExternalStore(subscribe, get, () => false);
  return [
    sound,
    (next: boolean) => {
      try {
        localStorage.setItem(NAME, next ? "on" : "off");
      } catch {}
      set(next);
      if (next) ring();
    },
  ] as const;
}

/** Two notes of a counter bell. */
export function ring() {
  if (!audio) return;
  for (const [i, pitch] of [1318, 1760].entries()) {
    const at = audio.currentTime + i * 0.16;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0.35, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
    note.connect(volume).connect(audio.destination);
    note.start(at);
    note.stop(at + 0.9);
  }
}
