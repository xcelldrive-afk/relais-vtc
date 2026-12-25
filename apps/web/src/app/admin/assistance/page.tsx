import { Chevron } from "@/components/icons";
import { formatEuros, formatParis, toParisLocal } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { listCompanies, listMissions, missionPayState } from "@/lib/assistance";
import { isDriverPilot } from "@/lib/pilot-config";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { markPaidAction } from "./actions";
import { AddCompany } from "./company-form";

export const metadata: Metadata = { title: "Assistance", robots: { index: false } };

const ERRORS: Record<string, string> = {
  paidOn: "Date de paiement invalide (pas dans le futur).",
  not_completed: "La mission n'est pas encore terminée.",
  not_found: "Mission introuvable.",
};
const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

async function Content({ searchParams }: { searchParams: Promise<{ ajoute?: string; paye?: string; erreur?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const [companies, missions, sp] = await Promise.all([listCompanies(adminId), listMissions(adminId), searchParams]);
  const today = toParisLocal(new Date()).slice(0, 10);
  const late = missions.filter((m) => missionPayState(m) === "en retard").length;
  const waiting = missions.filter((m) => ["en attente", "en retard"].includes(missionPayState(m)));
  const known = waiting.filter(m => m.totalCents !== null);
  const waitingCents = known.reduce((s, m) => s + (m.totalCents ?? 0), 0);
  return (
    <>
      {(sp.ajoute || sp.paye) && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          {sp.ajoute ? "Assisteur ajouté." : "Paiement noté dans le dossier."}
        </p>
      )}
      {sp.erreur && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-semibold">{ERRORS[sp.erreur] ?? "Action impossible."}</p>}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Missions</h2>
          {companies.some((c) => c.active) && (
            <Link href="/admin/assistance/nouvelle" className="flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
              Nouvelle mission
            </Link>
          )}
        </div>
        {waiting.length > 0 && (
          <p className="text-sm">
            Sans paiement noté : <strong>{waiting.length}</strong> mission{waiting.length > 1 ? "s" : ""}, {known.length ? formatEuros(waitingCents) : "montants inconnus"}{known.length < waiting.length && " · montants partiels ou inconnus"}
            {late > 0 && <> · dont <strong>{late}</strong> en retard</>}.
          </p>
        )}
        {missions.length === 0 ? (
          <p className="text-muted">Aucune mission pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {missions.map((m) => {
              const state = missionPayState(m);
              return (
                <li id={`mission-${m.bookingId}`} key={m.bookingId} className="flex flex-col gap-1 rounded-2xl border border-line bg-raised p-4">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/espace/courses/${m.bookingId}`} className="font-semibold text-brand underline">
                      {m.company} · dossier {m.fileNumber}
                    </Link>
                    <span className="text-sm font-semibold">{m.totalCents===null?"Montant non renseigné":formatEuros(m.totalCents)}</span>
                  </span>
                  <span className="text-sm text-muted">
                    {formatParis(m.pickupAt)} · {m.pickupAddress} → {m.dropoffAddress}
                  </span>
                  <span className="text-sm">
                    {STATUS_LABELS[m.status as keyof typeof STATUS_LABELS] ?? m.status}
                    {m.driver && ` · ${m.driver}`} · paiement : <strong>{state==="payée"?"noté (non rapproché)":state}</strong>
                    {m.paidOn && ` le ${day(m.paidOn)}`}
                    {!m.paidOn && m.dueOn && ` (échéance ${day(m.dueOn)})`}
                  </span>
                  {m.status === "completed" && !m.paidOn && (
                    <form action={markPaidAction} className="mt-1 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={m.bookingId} />
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-semibold text-muted">Payée le</span>
                        <input type="date" name="paidOn" defaultValue={today} max={today} required className="min-h-11 rounded-xl border border-line bg-raised px-3" />
                      </label>
                      <button type="submit" className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold">
                        Noter le paiement
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-bold">Assisteurs</h2>
        {companies.length === 0 && <p className="text-muted">Ajoute les sociétés d&apos;assistance chez qui XCELL est référencée.</p>}
        <ul className="flex flex-col gap-2">
          {companies.map((c) => (
            <li key={c.id} className="rounded-2xl border border-line bg-raised p-4 text-sm">
              <p className="font-semibold">{c.name}{!c.active && " (inactif)"}</p>
              <p className="text-muted">
                Paiement à {c.paymentDays} jours · marge {c.marginBp / 100} %{c.acceptedFees && ` · frais acceptés : ${c.acceptedFees}`}
                {c.contactEmail && ` · ${c.contactEmail}`}
              </p>
              {c.notes && <p className="mt-1 whitespace-pre-line">{c.notes}</p>}
            </li>
          ))}
        </ul>
        <AddCompany />
      </section>
    </>
  );
}

export default function AssistancePage({ searchParams }: { searchParams: Promise<{ ajoute?: string; paye?: string; erreur?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Sociétés d&apos;assistance</h1>
      <p className="text-muted">
        Saisis chaque mission reçue, fais-la ou partage-la au réseau avec la marge XCELL, puis note le paiement de l&apos;assisteur : le
        chauffeur qui a roulé est prévenu que sa part est due.
      </p>
      {isDriverPilot(process.env)&&<Link href="/admin/assistance/suivi" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-brand bg-brand-soft px-4 py-3 font-semibold text-brand"><span>Centre de suivi des missions et règlements</span><Chevron/></Link>}
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
