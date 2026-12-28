/** Être réservable : étapes de la fiche d'un chauffeur. Les étapes faites viennent de la base (migration 0108). */
type Step = { code: string; needed: boolean; title: string; why: string; href: string; /** Dans une phrase : « il manque… ». */ short: string };

const STEPS: readonly Step[] = [
  { code: "verified", needed: true, title: "Fiche validée", why: "Relais VTC contrôle ta fiche. Ta page s’ouvre ensuite.", href: "/espace/pieces", short: "la validation de ta fiche" },
  { code: "tariff", needed: true, title: "Tarifs", why: "Sans eux, ta page est fermée et ton prix ne s’affiche pas.", href: "/espace/tarifs", short: "tes tarifs" },
  { code: "vehicle", needed: true, title: "Véhicule et immatriculation", why: "Le client veut savoir dans quoi il monte. Sans lui : « Véhicule à préciser ».", href: "/espace/profil/vehicules", short: "ton véhicule" },
  { code: "billing", needed: true, title: "Société et registre VTC", why: "Obligatoire sur ton bon de commande en cas de contrôle, et sur tes factures : adresse, SIRET, registre VTC et TVA.", href: "/espace/facturation", short: "ton registre VTC, ton SIRET, ton adresse et ta TVA" },
  { code: "listed", needed: true, title: "Visible dans l’annuaire", why: "Indique ta ville et coche la case, pour que de nouveaux clients te trouvent.", href: "/espace/profil", short: "ta présence dans l’annuaire" },
  { code: "alerts", needed: true, title: "Alertes sur ton téléphone", why: "Après 1 h sans réponse, le client peut choisir un autre chauffeur.", href: "/espace/notifications", short: "les alertes sur ton téléphone" },
  { code: "photo", needed: false, title: "Photo du véhicule", why: "Elle s’affiche dans l’annuaire et sur ta page.", href: "/espace/profil/vehicules#photos", short: "une photo de ton véhicule" },
  { code: "facts", needed: false, title: "Langues, services et paiements", why: "Les clients filtrent l’annuaire par langue.", href: "/espace/profil/fiche", short: "tes langues et services" },
  { code: "intro", needed: false, title: "Présentation", why: "Quelques lignes avec tes mots, relues avant publication.", href: "/espace/profil/fiche#presentation", short: "ta présentation" },
  { code: "calendar", needed: false, title: "Agenda relié", why: "Tes courses dans ton téléphone, et moins de doubles réservations.", href: "/espace/agenda", short: "ton agenda" },
];

export type ReadyStep = Step & { done: boolean; /** Rien à faire pour le chauffeur : Relais VTC s'en occupe. */ waiting: boolean };
export type Ready = { steps: ReadyStep[]; done: number; total: number; todo: ReadyStep[]; /** Toutes les étapes nécessaires sont faites. */ open: boolean };

/** `photo` : faux si l'envoi de photos est fermé, l'étape ne compte pas. `calendar` : faux pour l'administrateur, qui ne le voit pas. */
export function readiness(done: readonly string[], { photo, calendar = true }: { photo: boolean; calendar?: boolean }): Ready {
  const steps = STEPS.filter((s) => (s.code !== "photo" || photo) && (s.code !== "calendar" || calendar)).map((s) => ({
    ...s, done: done.includes(s.code), waiting: (s.code === "verified" && !done.includes("verified")) || (s.code === "intro" && done.includes("intro-review")),
  }));
  return { steps, done: steps.filter((s) => s.done).length, total: steps.length, todo: steps.filter((s) => !s.done && !s.waiting), open: steps.every((s) => s.done || !s.needed) };
}

const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] ?? "");
/** Rappel que l'administrateur relit et envoie lui-même. */
export function reminder(r: Ready, origin: string): string {
  const needed = r.todo.filter((s) => s.needed), url = `${origin.replace(/\/+$/, "")}/espace/profil/pret`;
  return needed.length
    ? `Bonjour, pour rouler en règle et recevoir des réservations sur Relais VTC, il manque ${list(needed.map((s) => s.short))}. Tout est ici, étape par étape : ${url}`
    : `Bonjour, ta fiche Relais VTC est presque complète. Pour être choisi plus souvent, ajoute ${list(r.todo.map((s) => s.short))} : ${url}`;
}
const ADMIN: Record<string, string> = { verified: "validation", listed: "annuaire", alerts: "alertes sur son téléphone", facts: "langues et services", vehicle: "véhicule", billing: "société et registre VTC" };
/** Pour l'administrateur. */
export const missingLine = (r: Ready) => list(r.steps.filter((s) => !s.done).map((s) => (ADMIN[s.code] ?? s.title.toLowerCase()) + (s.code === "intro" && s.waiting ? " (à relire)" : "")));
