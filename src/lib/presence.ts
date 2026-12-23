// How a guest proves they are in the café. The QR code on a table can be
// photographed, so holding its link is not enough to order. Keep this file free
// of app imports: the tests and prisma/cafe.mts run it directly.
import { createHmac, timingSafeEqual } from "node:crypto";

export type Position = { latitude: number; longitude: number; accuracy: number };
type Place = { latitude: number; longitude: number; radiusMetres: number };

const EARTH = 6371000;
/** A position less certain than this says nothing about which building it is. */
const TOO_VAGUE = 500;
/** Walls make phones unsure indoors. They get this much benefit of the doubt. */
const DOUBT = 100;

export function metresBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function judge(place: Place, phone: Position): "here" | "far" | "vague" {
  if (phone.accuracy > TOO_VAGUE) return "vague";
  const away = metresBetween(place, phone) - Math.min(phone.accuracy, DOUBT);
  return away <= place.radiusMetres ? "here" : "far";
}

/** How long a counter code is shown for. It keeps working for one turn longer. */
export const CODE_TURN = 15 * 60 * 1000;

const codeFor = (key: string, turn: number) =>
  String(
    createHmac("sha256", key).update(`counter:${turn}`).digest().readUInt32BE() % 1000000,
  ).padStart(6, "0");

/** The code staff read out to guests whose phones can't share a location. */
export const counterCode = (key: string, now = Date.now()) =>
  codeFor(key, Math.floor(now / CODE_TURN));

export function isCounterCode(key: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return false;
  const turn = Math.floor(now / CODE_TURN);
  const matches = [turn, turn - 1].map((t) =>
    timingSafeEqual(Buffer.from(codeFor(key, t)), Buffer.from(code)),
  );
  return matches.includes(true);
}
