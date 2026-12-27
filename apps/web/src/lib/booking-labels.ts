import { platformLabel, toParisLocal, type RidePlatform } from "@relais/shared";

export const STATUS_LABELS: Record<string, string> = {
  draft: "Demande à confirmer",
  quoted: "Devis à suivre",
  confirmed: "Confirmée",
  accepted: "Acceptée",
  en_route: "En route",
  arrived: "Sur place",
  on_board: "À bord",
  completed: "Terminée",
  cancelled: "Annulée",
  no_show: "Client absent",
};

/** « Aujourd'hui », « Demain » ou « vendredi 18 décembre », en heure de Paris. */
export function dayLabel(d: Date, now: Date = new Date()): string {
  const key = toParisLocal(d).slice(0, 10);
  if (key === toParisLocal(now).slice(0, 10)) return "Aujourd'hui";
  if (key === toParisLocal(new Date(now.getTime() + 86_400_000)).slice(0, 10)) return "Demain";
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(d);
}

export const timeLabel = (d: Date) => toParisLocal(d).slice(11);

/** Titre d'une course dans les listes : client du fichier, plateforme, ou course d'un collègue. */
export function rideTitle(b: { isOwner: boolean; clientName: string | null; platform?: RidePlatform; fileNumber?: string }): string {
  if (!b.isOwner) return "Course d'un collègue";
  if (b.fileNumber) return `Mission d'assistance · dossier ${b.fileNumber}`;
  return b.clientName ?? (b.platform ? platformLabel(b.platform) : "Client");
}
