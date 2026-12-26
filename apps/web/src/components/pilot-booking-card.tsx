import Link from "next/link";
import type { PilotBookingPage } from "@/lib/drivers/pilot-booking-page";
import { isDriverPilot } from "@/lib/pilot-config";

/** Vraie version : mêmes états, sans les consignes de l'essai. */
const live = {
  missing: { title: "Fiche à compléter", text: "Complète ta fiche chauffeur pour ouvrir ta page de réservation.", href: "/bienvenue", action: "Compléter ma fiche" },
  pending: { title: "Fiche en cours de vérification", text: "Relais VTC contrôle ta fiche et tes pièces. Ta page de réservation s’ouvre dès la validation.", href: "/espace/pieces", action: "Voir mes pièces" },
  tariff_missing: { title: "Tarifs à renseigner", text: "Ta fiche est validée. Ajoute tes tarifs pour recevoir des demandes.", href: "/espace/tarifs", action: "Saisir mes tarifs" },
  suspended: { title: "Compte suspendu", text: "Ta page de réservation est fermée. Contacte Relais VTC.", href: "/espace/retour", action: "Contacter Relais VTC" },
  unavailable: { title: "Page de réservation indisponible", text: "Ta page ne répond pas malgré une fiche validée et des tarifs renseignés. Signale-le nous.", href: "/espace/retour", action: "Signaler le problème" },
} as const;

const test = {
  missing: { title: "Fiche à compléter", text: "Complète ta fiche chauffeur avant les essais.", href: "/bienvenue", action: "Compléter ma fiche" },
  pending: { title: "Validation pilote en attente", text: "XCELL doit valider la fiche de test avant que la page de réservation puisse s’ouvrir. Ne dépose aucun justificatif réel dans le pilote.", href: "/espace/retour", action: "Signaler que ma fiche est prête" },
  tariff_missing: { title: "Tarifs à renseigner", text: "La fiche est validée. Ajoute une grille de tarifs fictifs pour rendre la page de réservation accessible.", href: "/espace/tarifs", action: "Saisir mes tarifs de test" },
  suspended: { title: "Compte suspendu", text: "Le lien de réservation reste indisponible. Contacte l’équipe du pilote.", href: "/espace/retour", action: "Contacter XCELL" },
  unavailable: { title: "Page de réservation indisponible", text: "La page ne répond pas encore malgré une fiche validée et des tarifs renseignés. Signale le problème à XCELL, sans données client.", href: "/espace/retour", action: "Signaler le problème" },
} as const;

export function PilotBookingCard({ state }: { state: PilotBookingPage }) {
  const ready = state.kind === "ready";
  const pilot = isDriverPilot(process.env);
  const status = ready ? null : (pilot ? test : live)[state.kind];
  return (
    <section aria-label="Ma page de réservation" className="rounded-2xl border border-line bg-raised p-5 sm:p-6">
      <p className={`text-sm ${ready ? "text-brand" : "text-ink"}`}>{ready ? "Page accessible" : "Action nécessaire"}</p>
      <h2 className="mt-1 text-xl">{ready ? (pilot ? "Teste ta première réservation" : "Ta page de réservation est ouverte") : status?.title}</h2>
      <p className="mt-2 text-sm text-muted">{ready ? (pilot ? "Simule une course Gare de Nantes → Aéroport Nantes Atlantique avec des coordonnées fictives. Le trajet reste une demande à traiter, pas une course confirmée." : "Partage ce lien avec tes clients : ils voient ton prix et t’envoient leur demande. Tu confirmes ou tu refuses.") : status?.text}</p>
      {ready && <p className="mt-2 break-all text-sm font-semibold text-ink">/{state.slug}</p>}
      {ready ? (
        <a href={state.href} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl border border-line px-5 font-semibold text-ink hover:bg-sunken">{pilot ? "Ouvrir mon lien de test" : "Ouvrir ma page"}</a>
      ) : status && (
        <Link href={status.href} prefetch={false} className="mt-4 flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold text-brand">{status.action}</Link>
      )}
      {pilot && <p className="mt-3 text-xs text-muted">Ne partage pas ce lien avec des clients réels. Aucun paiement réel.</p>}
    </section>
  );
}
