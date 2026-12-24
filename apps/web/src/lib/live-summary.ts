import type { LiveTrip } from "@/lib/live-ride-types";

const clock = (ms: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(ms);
const minutes = (s: number) => Math.max(1, Math.round(s / 60));

/** Textes du suivi : toujours une estimation, jamais une promesse ; l'âge de la position est affiché s'il dépasse une minute. */
export function liveSummary(t: LiveTrip, now: number | null): { title: string; detail: string } {
  const live = ["en_route", "arrived", "on_board"].includes(t.status);
  if (!t.car) {
    const length = t.route ? `Trajet d'environ ${minutes(t.route.durationS)} min` : "Votre trajet";
    return { title: length, detail: live ? "Votre chauffeur ne partage pas sa position pour le moment. Les étapes restent à jour ci-dessus." : "Durée estimée, hors conditions de circulation. La position du chauffeur peut s'afficher ici pendant la course." };
  }
  if (t.status === "arrived") return { title: "Votre chauffeur est sur place", detail: "Rejoignez-le au point de départ." };
  const age = now !== null && t.recordedAt ? Math.max(0, now - Date.parse(t.recordedAt)) : 0;
  const stale = age > 60_000 ? ` Position d'il y a ${Math.floor(age / 60_000)} min.` : "";
  if (!t.route) return { title: "Votre chauffeur avance", detail: `Heure d'arrivée indisponible.${stale}` };
  if (t.route.durationS === 0) return { title: t.status === "on_board" ? "Vous arrivez" : "Votre chauffeur arrive", detail: `À moins de 100 mètres.${stale}` };
  const left = Math.max(0, t.route.durationS * 1000 - age);
  const at = now === null ? "" : ` vers ${clock(now + left)}`;
  return {
    title: t.status === "on_board" ? `Arrivée estimée${at}` : `Votre chauffeur est à environ ${minutes(left / 1000)} min`,
    detail: `${t.status === "on_board" ? `Encore environ ${minutes(left / 1000)} min.` : `Arrivée estimée${at}.`} Estimation${t.route.source === "google" ? "" : ", hors trafic"}.${stale}`,
  };
}
