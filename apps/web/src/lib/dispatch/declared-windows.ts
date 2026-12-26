import { parisLocalToUtc, toParisLocal } from "@relais/shared";

const HOUR = 3_600_000;

function uniqueParisInstant(value: string) {
  const d = parisLocalToUtc(value);
  if (!d || toParisLocal(d) !== value) return null;
  if ([-HOUR,HOUR].some((delta) => toParisLocal(new Date(+d + delta)) === value)) return null;
  return d;
}

export function parseDeclaredWindow(start: string, end: string, now: Date) {
  const a = uniqueParisInstant(start);
  const b = uniqueParisInstant(end);
  if (!a || !b || !Number.isFinite(+now) || +b <= +now || +a >= +b ||
      +b - +a > 24 * HOUR || +b > +now + 31 * 24 * HOUR) return null;
  return { startsAt: a.toISOString(), endsAt: b.toISOString() };
}
