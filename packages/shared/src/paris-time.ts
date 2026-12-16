/**
 * Heures saisies et affichées en heure de Paris, enregistrées en UTC.
 */

function parts(d: Date, opts: Intl.DateTimeFormatOptions, locale = "en-GB") {
  const p = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Paris", ...opts }).formatToParts(d);
  return (t: string) => p.find((x) => x.type === t)?.value ?? "";
}

/** Décalage de Paris par rapport à UTC (en ms) à un instant donné. */
function parisOffsetMs(at: number): number {
  const v = parts(new Date(at), { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const n = (t: string) => Number(v(t));
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - Math.floor(at / 60_000) * 60_000;
}

/** Instant d'une heure locale de Paris "YYYY-MM-DDTHH:mm", ou null si la chaîne est illisible. */
export function parisLocalToUtc(local: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(guess);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  const first = guess - parisOffsetMs(guess);
  return new Date(guess - parisOffsetMs(first));
}

/** "YYYY-MM-DDTHH:mm" en heure de Paris (valeur d'un champ datetime-local). */
export function toParisLocal(d: Date): string {
  const v = parts(d, { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  return `${v("year")}-${v("month")}-${v("day")}T${v("hour")}:${v("minute")}`;
}

/** « ven. 18/12 · 06:00 » */
export function formatParis(d: Date): string {
  const v = parts(d, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "fr-FR");
  return `${v("weekday")} ${v("day")}/${v("month")} · ${v("hour")}:${v("minute")}`;
}
