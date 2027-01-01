import { Back } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { getAdminPilotReadiness, PILOT_STATE_LABELS, PILOT_TECHNICAL_LABELS, type PilotState, type TechnicalKey } from "@/lib/admin-pilot-readiness";
import { getAdminLaunchReadiness, LAUNCH_STATES, type LaunchRow } from "@/lib/admin-launch-readiness";
import { isDriverPilot } from "@/lib/pilot-config";
import {StorageProbeForm} from "./storage-form";

export const metadata: Metadata = { title: "Préparation du pilote", robots: { index: false, follow: false } };
const guidance: Record<PilotState, string> = {
  pending: "Vérifier la fiche fictive dans l’espace administrateur.",
  suspended: "Aucun test tant que la suspension n'est pas résolue.",
  missing_tariff: "Vérifier la grille de test et le lien du chauffeur.",
  unavailable: "Vérifier l’état technique du pilote avant de réessayer.",
  ready: "Le profil public s’affiche ; l'envoi d'une demande reste à tester.",
};

export default async function AdminPilotPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const id = await adminIdOrNotFound();
  const [report, launch] = await Promise.all([getAdminPilotReadiness(id).catch(() => null),getAdminLaunchReadiness(id).catch(() => null)]);
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-6 sm:px-7 sm:py-8">
      <Back href="/admin">Administration</Back>
      <header className="grid min-w-0 gap-2">
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Préparation du pilote</h1>
        <p className="max-w-prose text-muted">Repère les blocages avant d’inviter des chauffeurs testeurs. Ce contrôle ne valide aucun compte, ne crée aucune course et n’envoie rien.</p>
      </header>
      <section aria-labelledby="launch" className="grid gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6">
        <h2 id="launch" className="font-display text-xl font-bold">Préparation au lancement</h2>
        <p className="text-sm text-muted">Diagnostic de présence et de configuration sur le pilote uniquement. Aucun test de réservation, envoi, paiement ou fournisseur externe n’est déclenché. Aucun résultat n’autorise la mise en production.</p>
        {launch?<><LaunchCheck row={launch.isolation}/><h3 className="font-semibold">Parcours métier</h3><ul className="grid gap-2 sm:grid-cols-2">{launch.schema.map(row=><li key={row.key}><LaunchCheck row={row}/></li>)}</ul><h3 className="font-semibold">Intégrations</h3><ul className="grid gap-2 sm:grid-cols-2">{launch.settings.map(row=><li key={row.key}><LaunchCheck row={row}/></li>)}</ul></>:<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Diagnostic indisponible : aucun état technique du lancement confirmé.</p>}
        {launch?.isolation.state==="present"&&launch.settings.some(row=>row.key==="storage"&&row.state==="configured")?<StorageProbeForm/>:null}
        <div className="grid gap-2 rounded-xl border border-line p-4"><h3 className="font-semibold">Essais réels non vérifiés</h3>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>Réservation de bout en bout avec passager fictif : tarif, demande, acceptation, annulation et reçu.</li>
            <li>GPS et notifications Android/iOS : essai physique avec chauffeurs consentants, hors production.</li>
            <li>Stockage privé et alertes e-mail : vérifier avec pièces fictives et une boîte de recette.</li>
            <li>Aucun paiement réel : vérifier uniquement le parcours simulé et les conditions avant activation.</li>
            <li>Publication mobile : comptes développeurs, autorisations, signature et vérification sur téléphone.</li>
            <li>Avant un lancement commercial : documents et assurance, conditions légales, sauvegarde et validation de la version de production.</li>
          </ul>
        </div>
      </section>
      {!report ? <p role="alert" className="rounded-2xl bg-accent-soft p-5">Impossible de vérifier le pilote pour le moment. Aucun résultat n’est confirmé. Réessaie dans un instant.</p> : <>
        <section aria-labelledby="technique" className="grid gap-3 rounded-3xl border border-line bg-raised p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="technique" className="font-display text-xl font-bold">Contrôle technique</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-bold text-ink ${report.technicalReady ? "bg-brand-soft" : "bg-accent-soft"}`}>{report.technicalReady ? "Tous les éléments présents" : "Blocage avant le test"}</span>
          </div>
          <p className="text-sm text-muted">Présence des fonctions et tables de réservation dans la base du pilote. Cela ne remplace pas un trajet d’essai complet.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(Object.entries(PILOT_TECHNICAL_LABELS) as [TechnicalKey, string][]).map(([key, label]) => (
              <li key={key} className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-surface px-3 py-3 text-sm">
                <span>{label}</span><span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold text-ink ${report.checks[key] ? "bg-brand-soft" : "bg-accent-soft"}`}>{report.checks[key] ? "Présent" : "Manquant"}</span>
              </li>
            ))}
          </ul>
          {!report.technicalReady && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Ne lance pas de demande tant que les éléments manquants n’ont pas été rétablis dans la base de test. Vérifie notamment la migration 0033 si la protection anti-doublon manque.</p>}
        </section>
        <section aria-labelledby="profils" className="grid gap-3">
          <h2 id="profils" className="font-display text-xl font-bold">Fiches chauffeurs contrôlées</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {(Object.entries(PILOT_STATE_LABELS) as [PilotState, string][]).map(([key, label]) => <div key={key} className="rounded-2xl border border-line bg-raised p-3">
              <p className="text-sm text-muted">{label}</p><p className="mt-1 font-display text-2xl font-bold tabular-nums">{report.counts[key]}</p>
            </div>)}
          </div>
          {report.truncated && <p role="status" className="text-sm text-muted">Les résultats couvrent les 50 premières fiches chargées, pas l’ensemble du réseau.</p>}
          {!report.items.length ? <p className="rounded-2xl border border-line bg-raised p-4">Il n’y a encore aucune fiche chauffeur dans ce pilote. Crée un compte de recette fictif avant d’inviter des testeurs.</p> : <ul className="grid gap-2">
            {report.items.map(item => <li key={item.id} className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><p className="break-words font-bold">{item.company}</p><span className={`rounded-full px-2 py-1 text-xs font-bold text-ink ${item.state === "ready" ? "bg-brand-soft" : "bg-accent-soft"}`}>{PILOT_STATE_LABELS[item.state]}</span></div>
                <p className="mt-1 text-sm text-muted">{guidance[item.state]}</p>
              </div>
              {item.canTry ? <a href={`/${encodeURIComponent(item.slug)}?vers=aeroport-nantes-atlantique`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink">Ouvrir en test ↗</a> : item.state === "pending" ? <Link href="/admin/chauffeurs?statut=pending" className="flex min-h-11 items-center justify-center rounded-xl border border-line px-3 text-sm font-semibold text-brand">Voir les fiches à vérifier</Link> : null}
            </li>)}
          </ul>}
          <p className="text-xs text-muted">Aucune coordonnée de client ni pièce justificative n’est affichée. Utilise uniquement des données fictives et une Preview protégée.</p>
        </section>
      </>}
    </main>
  );
}

function LaunchCheck({row}:{row:LaunchRow}){
 const style=row.state==="missing"||row.state==="blocked"?"bg-accent-soft":"bg-sunken";
 return <div className="grid h-full gap-1 rounded-xl border border-line bg-surface p-3 text-sm"><div className="flex flex-wrap items-start justify-between gap-2"><span className="font-semibold">{row.label}</span><span className={`rounded-full px-2 py-1 text-xs font-semibold ${style}`}>{LAUNCH_STATES[row.state]}</span></div><p className="text-muted">{row.detail}</p></div>;
}
