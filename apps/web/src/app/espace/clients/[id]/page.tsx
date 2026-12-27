import { Back, group, Row } from "@/components/ui";
import { formatEuros, normalizePhone } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { hasFullApp,isPilotPhoneAuthEnabled } from "@/lib/pilot-config";
import { ContactActions } from "@/components/contact-actions";
import { PortfolioMetrics } from "@/components/client-portfolio";
import { getClientPortfolio } from "@/lib/client-portfolio";
import { ClientLinkPanel } from "./link-panel";
import { getClient } from "@/lib/clients";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { ClientForm } from "./client-form";
import { PrivacyPanel } from "./privacy-panel";

export const metadata: Metadata = { title: "Fiche client" };

const when = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const c = await getClient(driverId, id);
  if (!c) notFound();
  const pilot = hasFullApp(process.env);
  const portfolio = pilot ? await getClientPortfolio(driverId,"",1,id).catch(()=>null) : null;
  const linkStatus = portfolio?.items[0]?.linkStatus;
  const done = c.history.filter((r) => r.status === "completed");
  const spent = done.reduce((s, r) => s + r.totalCents, 0);
  return (
    <>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{c.fullName}</h1>
      <p className="text-muted">
        {c.rides === 0 ? "Aucune course" : `${c.rides} course${c.rides > 1 ? "s" : ""}`}
        {!pilot && done.length > 0 ? ` · ${formatEuros(spent)} de courses terminées dans l’historique affiché` : ""}
      </p>
      <Link href={`/espace/courses/nouvelle?client=${c.id}`} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
        Nouvelle course pour ce client
      </Link>
      {hasFullApp(process.env) && <p className="rounded-2xl bg-brand-soft p-4 text-sm">Client rattaché à ton espace. Pour chaque course confirmée, tu peux choisir une commission ou la transmettre sans commission à un collègue. Le client reste rattaché à toi.</p>}
      {pilot && (portfolio ? <PortfolioMetrics summary={portfolio.summary} detail/> : <p role="alert" className="rounded-2xl bg-accent-soft p-3 text-sm">Indicateurs indisponibles.</p>)}
      {pilot && <ContactActions title="Contacter ce client" phone={c.phone} email={c.email} />}
      <ClientForm client={c} />
      {linkStatus && <ClientLinkPanel key={id} clientId={id} status={linkStatus} hasEmail={Boolean(c.email)} hasPhone={Boolean(c.phone&&normalizePhone(c.phone))} phoneEnabled={isPilotPhoneAuthEnabled(process.env)}/>}
      {pilot && done.length > 0 && <div className={group}><Row href={`/espace/clients/${c.id}/releve`} detail="Toutes ses courses du mois en un document">Relevé mensuel</Row></div>}
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-bold">Historique</h2>
        {c.history.length>=100&&<p className="text-xs text-muted">Les 100 derniers dossiers sont affichés. Les indicateurs incluent tout l’historique.</p>}
        {c.history.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Aucune course pour ce client.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {c.history.map((r) => (
              <li key={r.id}>
                <Link href={`/espace/courses/${r.id}`} className="grid gap-2 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <span className="flex min-w-0 grow flex-col">
                    <span className="font-semibold">{when(r.pickupAt)}</span>
                    <span className="break-words text-sm text-muted">{r.pickupAddress} → {r.dropoffAddress}</span>
                  </span>
                  <span className="flex flex-col items-start sm:items-end">
                    <span className="font-semibold tabular-nums">{formatEuros(r.totalCents)}</span>
                    <span className="text-xs text-muted">{STATUS_LABELS[r.status] ?? r.status}</span>
                    {pilot && r.share && <span className="text-xs font-semibold text-brand">{r.share.commissionBp === 0 ? "Sans commission" : `Commission ${r.share.commissionBp / 100} %`} · {r.share.status === "offered" ? "proposée" : "fixée"}</span>}
                    {pilot && r.status==="completed" && r.commissionCents!=null && <span className="text-xs font-semibold text-brand">Registre test : {formatEuros(r.commissionCents)}</span>}
                    {pilot && r.status==="completed" && r.share?.status==="accepted" && r.share.commissionBp>0 && r.commissionCents==null && <span className="text-xs text-muted">Commission non inscrite au registre test</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <PrivacyPanel clientId={c.id} />
    </>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Back href="/espace/clients">Mes clients</Back>
      <Suspense fallback={<RelaisLoader />}>
        <Detail params={params} />
      </Suspense>
    </main>
  );
}
