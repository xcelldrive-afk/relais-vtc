import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { ContactActions } from "@/components/contact-actions";
import { isDriverPilot } from "@/lib/pilot-config";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { portalUrl } from "@/lib/partner-portal";
import { getPartner, getPartnerCode, PARTNER_KINDS, partnerLink } from "@/lib/partners";
import { siteOrigin } from "@/lib/site-origin";
import { CopyLink, PartnerForm } from "./partner-form";
import { PortalPanel } from "./portal-panel";

export const metadata: Metadata = { title: "Partenaire" };

type Search = { mois?: string; nouveau?: string };
const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
const pct = (bp: number) => `${String(bp / 100).replace(".", ",")} %`;

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const { mois, nouveau } = await searchParams;
  const month = parseMonth(mois);
  const current = parseMonth(undefined);
  const [p, code] = await Promise.all([getPartner(driverId, id, month), getPartnerCode(driverId, id)]);
  if (!p || !code) notFound();
  const origin = await siteOrigin();
  const link = partnerLink(origin, code.slug, code.code);
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{p.name}</h1>
      <p className="text-muted">{PARTNER_KINDS[p.kind]} · commission {pct(p.commissionBp)}{p.active ? "" : " · désactivé"}</p>
      {nouveau && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">Partenaire ajouté. Envoie-lui son lien ou imprime son QR code.</p>
      )}

      {isDriverPilot(process.env) && <ContactActions title="Contacter le partenaire" phone={p.phone} email={p.email} message="Bonjour, je vous contacte au sujet de notre partenariat Relais VTC." />}

      <section aria-labelledby="lien" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
        <h2 id="lien" className="font-display text-lg font-bold">Son lien de réservation</h2>
        <p className="break-all rounded-xl bg-sunken p-3 text-sm">{link}</p>
        <p className="text-sm text-muted">
          Ses clients arrivent sur ta page avec « Recommandé par {p.name} ». Chaque demande envoyée par ce lien lui est rattachée.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG généré à la demande, privé */}
          <img src={`/espace/partenaires/${p.id}/qr`} alt={`QR code du lien de ${p.name}`} width={140} height={140} className="rounded-xl border border-line bg-white" />
          <div className="flex flex-col gap-2">
            <CopyLink url={link} />
            <a href={`/espace/partenaires/${p.id}/qr?telecharger=1`} className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink">
              Télécharger le QR code
            </a>
          </div>
        </div>
      </section>

      <PortalPanel partnerId={p.id} name={p.name} url={p.portalToken ? portalUrl(origin, p.portalToken) : null} active={p.active} />

      <section aria-labelledby="mois" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Link href={`/espace/partenaires/${p.id}?mois=${shiftMonth(month, -1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">←</Link>
          <h2 id="mois" className="font-display text-lg font-bold first-letter:uppercase">{monthLabel(month)}</h2>
          {month < current ? (
            <Link href={`/espace/partenaires/${p.id}?mois=${shiftMonth(month, 1)}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">→</Link>
          ) : (
            <span className="min-w-11" />
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-raised p-4">
            <p className="text-sm text-muted">Courses terminées · chiffre TTC</p>
            <p className="font-display text-xl font-bold tabular-nums">{p.totals.rides} · {formatEuros(p.totals.revenueCents)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-raised p-4">
            <p className="text-sm text-muted">Commission à lui verser</p>
            <p className="font-display text-xl font-bold tabular-nums">{formatEuros(p.totals.commissionCents)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a href={`/espace/partenaires/${p.id}/releve?mois=${month}`} className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink">
            Relevé du mois (PDF)
          </a>
          <a href={`/espace/partenaires/${p.id}/releve?mois=${month}&format=csv`} className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
            Relevé (CSV)
          </a>
        </div>
        {p.rides.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Aucune course apportée ce mois-ci.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {p.rides.map((r) => (
              <li key={r.id}>
                <Link href={`/espace/courses/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
                  <span className="flex min-w-0 grow flex-col">
                    <span className="font-semibold">{when(r.pickupAt)} · {r.clientName ?? "Client"}</span>
                    <span className="text-xs text-muted">{r.reference} · {STATUS_LABELS[r.status] ?? r.status}</span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="font-semibold tabular-nums">{formatEuros(r.totalCents)}</span>
                    <span className="text-xs text-muted">{r.completed ? `commission ${formatEuros(r.commissionCents)}` : "pas encore due"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PartnerForm values={{
        id: p.id, name: p.name, kind: p.kind, contactName: p.contactName, phone: p.phone, email: p.email,
        commission: String(p.commissionBp / 100).replace(".", ","), notes: p.notes, active: p.active,
      }} />
      <p className="text-xs text-muted">
        Montants indicatifs, à régler toi-même (virement ou bons d&apos;achat) : l&apos;appli ne verse rien pour l&apos;instant, et le statut
        d&apos;apporteur d&apos;affaires reste à faire valider par un juriste.
      </p>
    </>
  );
}

export default function PartnerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/espace/partenaires" className="min-h-11 content-center text-sm font-semibold text-brand">← Mes partenaires</Link>
      <Suspense fallback={<RelaisLoader />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
