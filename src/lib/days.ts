// A day at the café, which starts and ends at midnight there and not where the
// server is. Keep this file free of imports: the tests run it directly.

const DAY = 24 * 60 * 60 * 1000;

/** The date in a time zone, as 2026-12-23. */
export const dayAt = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" }).format(date);

export const isDay = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

export const shiftDay = (day: string, by: number) =>
  new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);

/** How far ahead of UTC a time zone is at some moment. */
function offset(at: number, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(at)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const { year, month, day, hour, minute, second } = parts;
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(at / 1000) * 1000;
}

function midnight(day: string, timeZone: string) {
  const utc = Date.parse(day);
  // Twice, because the clocks may change between the first guess and midnight.
  const guess = utc - offset(utc, timeZone);
  return new Date(utc - offset(guess, timeZone));
}

/** From midnight to midnight, not including the second. */
export const spanOf = (day: string, timeZone: string) => ({
  from: midnight(day, timeZone),
  to: midnight(shiftDay(day, 1), timeZone),
});
