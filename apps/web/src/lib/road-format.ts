/** « 1 h 05 », arrondi à cinq minutes : une durée hors circulation n'est pas à la minute près. */
export function roadDuration(seconds: number): string {
  const m = Math.max(5, Math.round(seconds / 300) * 5);
  return m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${String(m % 60).padStart(2, "0")}` : ""}`;
}
export const roadKm = (meters: number): string => `${Math.max(1, Math.round(meters / 1000))}\u00a0km`;
/** « 28 décembre 2026 » */
export const longDate = (day: string): string => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
