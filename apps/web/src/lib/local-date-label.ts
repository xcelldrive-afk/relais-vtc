/** « 2026-12-28T10:00 » (heure de Paris saisie) → « lundi 28 décembre à 10:00 ». Texte inchangé s'il n'a pas cette forme. */
export function localDateLabel(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(value);
  if (!m) return value;
  const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(day.getTime())) return value;
  return `${new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(day)} à ${m[4]}`;
}
