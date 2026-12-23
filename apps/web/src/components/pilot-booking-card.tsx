import Link from "next/link";
import type { PilotBookingPage } from "@/lib/drivers/pilot-booking-page";

const states = {
  missing: { title: "Fiche à compléter", text: "Complète ta fiche chauffeur avant les essais.", href: "/bienvenue", action: "Compléter ma fiche" },
  pending: { title: "Validation pilote en attente", text: "XCELL doit valider la fiche de test avant que la page de réservation puisse s’ouvrir. Ne dépose aucun justificatif réel dans le pilote.", href: "/espace/retour", action: "Signaler que ma fiche est prête" },
  tariff_missing: { title: "Tarifs à renseigner", text: "La fiche est validée. Ajoute une grille de tarifs fictifs pour rendre la page de réservation accessible.", href: "/espace/tarifs", action: "Saisir mes tarifs de test" },
  suspended: { title: "Compte suspendu", text: "Le lien de réservation reste indisponible. Contacte l’équipe du pilote.", href: "/espace/retour", action: "Contacter XCELL" },
  unavailable: { title: "Page de réservation indisponible", text: "La page ne répond pas encore malgré une fiche validée et des tarifs renseignés. Signale le problème à XCELL, sans données client.", href: "/espace/retour", action: "Signaler le problème" },
} as const;

export function PilotBookingCard({ state }: { state: PilotBookingPage }) {
  const ready = state.kind === "ready";
  const status = ready ? null : states[state.kind];
  return (
    <section aria-label="Première réservation pilote" className="rounded-3xl border border-line bg-raised p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-brand">Recette · Trajets fictifs</p>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold text-ink ${ready ? "bg-brand-soft" : "bg-accent-soft"}`}>
          {ready ? "Page accessible" : "Action nécessaire"}
        </span>
      </div>
      <h2 className="mt-3 font-display text-xl font-bold">{ready ? "Teste ta première réservation" : status?.title}</h2>
      <p className="mt-2 text-sm text-muted">{ready ? "Simule une course Gare de Nantes → Aéroport Nantes Atlantique avec des coordonnées fictives. Le trajet reste une demande à traiter, pas une course confirmée." : status?.text}</p>
      {ready && <p className="mt-2 break-all text-sm font-semibold text-ink">/{state.slug}</p>}
      {ready ? (
        <a href={state.href} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Ouvrir mon lien de test ↗</a>
      ) : status && (
        <Link href={status.href} prefetch={false} className="mt-4 flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold text-brand">{status.action}</Link>
      )}
      <p className="mt-3 text-xs text-muted">Ne partage pas ce lien avec des clients réels. Aucun paiement réel.</p>
    </section>
  );
}
