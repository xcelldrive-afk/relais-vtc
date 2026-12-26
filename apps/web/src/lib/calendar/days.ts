import { toParisLocal } from "@relais/shared";

const hour = (d: Date) => toParisLocal(d).slice(11, 16);

/** Heures occupées rangées par jour de Paris (« 10:00 à 11:30 »), coupées à minuit. */
export function busyByDay(busy: readonly { start: Date; end: Date }[], days: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const b of busy) {
    const first = toParisLocal(b.start).slice(0, 10), last = toParisLocal(new Date(+b.end - 1)).slice(0, 10);
    for (const d of days) {
      if (d < first || d > last) continue;
      const text = d > first && d < last ? "toute la journée" : d > first ? `jusqu’à ${hour(b.end)}` : d < last ? `à partir de ${hour(b.start)}` : `${hour(b.start)} à ${hour(b.end)}`;
      out.set(d, [...(out.get(d) ?? []), text]);
    }
  }
  return out;
}
