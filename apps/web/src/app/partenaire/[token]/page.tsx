import { MonthNav } from "@/components/ui";
import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { getPortal } from "@/lib/partner-portal";
import { partnerLink, partnerQrSvg } from "@/lib/partners";
import { siteOrigin } from "@/lib/site-origin";
import { CopyLink } from "@/components/copy-link";
import Link from "next/link";

export const metadata: Metadata = { title: "Espace partenaire", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
const pct = (bp: number) => `${String(bp / 100).replace(".", ",")} %`;

export default async function PartnerPortalPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ mois?: string }> }) {
  const [{ token }, { mois }] = await Promise.all([params, searchParams]);
  const p = await getPortal(token, mois);
  if (!p) notFound();
  const current = parseMonth(undefined);
  const base = `/partenaire/${token}`;
  const link = p.driver.verified ? partnerLink(await siteOrigin(), p.driver.slug, p.partner.code) : null;
  const qr = link ? await partnerQrSvg(link) : null;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-10">
      <div>
        <p className="text-sm text-muted">Espace partenaire · {p.driver.company}</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{p.partner.name}</h1>
        <p className="text-muted">Commission : {pct(p.partner.commissionBp)} du prix TTC des courses terminées</p>
      </div>

      {p.driver.verified && (
        <section aria-labelledby="reserver" className="grid gap-3 rounded-2xl bg-deep p-5 text-sand">
          <div><h2 id="reserver" className="text-xl">Réservez pour vos clients</h2><p className="mt-1 text-mist">Collez votre tableau d&apos;arrivées : chaque client a son prix, sa course et son lien de suivi.</p></div>
          <Link href={`${base}/reserver`} className="flex min-h-14 items-center justify-center rounded-xl bg-mint px-5 text-lg font-semibold text-deep">Ajouter des arrivées</Link>
        </section>
      )}

      {link && qr && (
        <section aria-labelledby="lien" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
          <h2 id="lien" className="font-display text-lg font-bold">Votre lien de réservation</h2>
          <p className="text-sm text-muted">Donnez-le à vos clients ou affichez le QR code : chaque demande envoyée par ce lien vous est rattachée.</p>
          <p className="break-all rounded-xl bg-sunken p-3 text-sm">{link}</p>
          <div className="flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- QR code généré sur le serveur */}
            <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qr)}`} alt="QR code de votre lien de réservation" width={140} height={140} className="rounded-xl border border-line bg-white" />
            <CopyLink url={link} />
          </div>
        </section>
      )}

      <section aria-labelledby="mois" className="flex flex-col gap-3">
        <MonthNav id="mois" label={monthLabel(p.month)} previous={`${base}?mois=${shiftMonth(p.month, -1)}`}
          next={p.month < current ? `${base}?mois=${shiftMonth(p.month, 1)}` : undefined} />
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-line bg-raised p-4">
            <p className="text-sm text-muted">Courses terminées</p>
            <p className="font-display text-xl font-bold tabular-nums">{p.totals.rides} · {formatEuros(p.totals.revenueCents)}</p>
            {p.totals.upcoming > 0 && <p className="text-sm text-muted">{p.totals.upcoming} à venir</p>}
          </div>
          <div className="rounded-2xl border border-line bg-raised p-4">
            <p className="text-sm text-muted">Votre commission</p>
            <p className="font-display text-xl font-bold tabular-nums">{formatEuros(p.totals.commissionCents)}</p>
          </div>
        </div>
        {p.rides.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Aucune course ce mois-ci.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {p.rides.map((r) => (
              <li key={r.reference} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-raised p-4">
                <div>
                  <p className="font-semibold">{when(r.pickupAt)}</p>
                  <p className="text-sm text-muted">{r.reference} · {STATUS_LABELS[r.status] ?? r.status}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p>{formatEuros(r.totalCents)}</p>
                  <p className={`text-sm ${r.completed ? "font-semibold" : "text-muted"}`}>{r.completed ? `+ ${formatEuros(r.commissionCents)}` : "en attente"}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <a href={`${base}/releve?mois=${p.month}`} className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink">Relevé du mois (PDF)</a>
          <a href={`${base}/releve?mois=${p.month}&format=csv`} className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Tableur (CSV)</a>
        </div>
      </section>

      <p className="text-xs text-muted">
        Relevé indicatif, ce n&apos;est pas une facture. Le règlement se fait par virement ou bons d&apos;achat, selon votre accord avec {p.driver.company}.
        Ce lien est personnel : ne le partagez pas.
      </p>
    </main>
  );
}
