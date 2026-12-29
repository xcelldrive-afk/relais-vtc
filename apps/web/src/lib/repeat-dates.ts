/** Dates d'un trajet répété, à l'heure de Paris : l'heure affichée ne bouge pas au changement d'heure. Partagé par l'écran et le serveur. */
export const MAX_RIDES = 12, MAX_WEEKS = 12;
/** Lundi = 1 … dimanche = 7. */
export const WEEK_DAYS = [[1, "Lun", "lundi"], [2, "Mar", "mardi"], [3, "Mer", "mercredi"], [4, "Jeu", "jeudi"], [5, "Ven", "vendredi"], [6, "Sam", "samedi"], [7, "Dim", "dimanche"]] as const;

export const weekDay = (local: string): number => new Date(`${local.slice(0, 10)}T00:00:00Z`).getUTCDay() || 7;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Les prochaines dates, après la course d'origine et après demain au plus tôt. `null` : choix illisible.
 * `weeks` compte des semaines entières à partir de la première date possible ; au plus 12 courses.
 */
export function repeatDates(source: string, today: string, choice: { days: unknown; weeks: unknown; time: unknown }): string[] | null {
  const { days, weeks, time } = choice;
  if (!Array.isArray(days) || days.length === 0 || days.length > 7 || !days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) return null;
  if (typeof weeks !== "number" || !Number.isInteger(weeks) || weeks < 1 || weeks > MAX_WEEKS) return null;
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const from = [source.slice(0, 10), today.slice(0, 10)].sort()[1]!, out: string[] = [];
  for (let i = 1; i <= weeks * 7 && out.length < MAX_RIDES; i++) { const day = addDays(from, i); if (days.includes(weekDay(day))) out.push(`${day}T${time}`); }
  return out;
}
