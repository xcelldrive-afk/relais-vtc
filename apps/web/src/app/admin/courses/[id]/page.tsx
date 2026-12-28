import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import { ContactActions } from "@/components/contact-actions";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, group, RouteLine } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { listOrders, type OfferState } from "@/lib/orders/admin";
import { getDirectory } from "@/lib/directory";
import { xcellCut } from "@/lib/orders/pricing";
import { orderState } from "../state";
import { CancelForm, ExternalForm, OfferForms } from "./forms";

export const metadata: Metadata = { title: "Course XCELL", robots: { index: false } };
const ANSWER: Record<OfferState, string> = { offered: "N’a pas répondu", accepted: "A accepté", declined: "A refusé", released: "S’est désisté", closed: "Prise par un autre" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound(), { id } = await params;
  const o = UUID.test(id) ? (await listOrders(adminId, id))?.[0] : undefined;
  if (!o) notFound();
  const searching = o.status === "searching" && o.pickupAt > new Date(), asked = new Set(o.offers.filter((x) => x.status === "offered").map((x) => x.slug));
  const others = searching ? (await getDirectory().catch(() => [])).filter((d) => !asked.has(d.slug)).map((d) => ({ slug: d.slug, company: `${d.company}, ${d.city}` })).sort((a, b) => a.company.localeCompare(b.company, "fr")) : [];
  const options = Object.keys(o.options) as OptionKind[];
  return <>
    <header className="grid gap-1.5"><h1 className="text-[2rem] leading-[1.1] tabular-nums sm:text-[2.5rem]">{formatParis(o.pickupAt)}</h1><p className={searching ? "font-medium text-brand" : "text-muted"}>{orderState(o)}</p><p className="text-sm text-muted">{o.reference}</p></header>
    <section aria-label="Trajet" className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
      <RouteLine from={o.pickup} to={o.dropoff} />
      <p className="border-t border-hairline pt-4 text-sm">{[o.vehicle === "van" ? "Van" : "Berline", `${o.passengers} passager${o.passengers > 1 ? "s" : ""}`, `${o.luggage} bagage${o.luggage > 1 ? "s" : ""}`, `${Math.round(o.distanceM / 1000)} km`, ...options.map((k) => OPTION_LABELS[k])].join(", ")}</p>
      {o.message && <p className="whitespace-pre-line rounded-xl bg-sunken p-3 text-sm">{o.message}</p>}
      <p className="flex items-baseline justify-between gap-4"><span className="text-muted">Prix du client</span><span className="font-display text-2xl font-medium tabular-nums">{formatEuros(o.totalCents)}</span></p>
      <p className="text-sm text-muted">Commission XCELL : {formatEuros(xcellCut(o.totalCents).xcell)}. Le chauffeur garde {formatEuros(xcellCut(o.totalCents).driver)}.</p>
    </section>
    <section className="grid gap-3 rounded-2xl border border-line bg-raised p-5"><h2 className="text-lg">{o.clientName}</h2><ContactActions title="Contacter le client" phone={o.phone} email={o.email} message={`Bonjour, Relais VTC au sujet de votre course ${o.reference}.`} /></section>
    {o.offers.length > 0 && <section aria-labelledby="reponses" className="grid gap-3"><h2 id="reponses" className="text-xl">Chauffeurs contactés</h2><ul className={group}>{o.offers.map((x) => <li key={x.slug} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3.5"><div><p className="font-medium">{x.company}</p><p className="text-sm text-muted">{[x.km !== null ? `${x.km} km` : null, ANSWER[x.status]].filter(Boolean).join(", ")}</p></div>{x.phone && <a href={`tel:${x.phone}`} className="inline-flex min-h-11 items-center font-medium text-brand">Appeler</a>}</li>)}</ul></section>}
    {searching && <section aria-labelledby="chercher" className="grid gap-4 rounded-2xl border border-line bg-raised p-5"><h2 id="chercher" className="text-xl">Trouver un chauffeur</h2><OfferForms id={o.id} drivers={others} /></section>}
    {(searching || (o.status === "external" && o.pickupAt > new Date())) && <details open={o.status === "external"} className="rounded-2xl border border-line bg-raised px-5"><summary className="min-h-14 cursor-pointer content-center font-medium">{o.status === "external" ? "Chauffeur hors du réseau" : "J’ai trouvé un chauffeur hors du réseau"}</summary><div className="pb-5"><ExternalForm id={o.id} known={o.external} /></div></details>}
    {(searching || (o.status === "external" && o.pickupAt > new Date())) && <details className="rounded-2xl border border-line px-5"><summary className="min-h-14 cursor-pointer content-center font-medium text-muted">Annuler la course</summary><div className="pb-5"><CancelForm id={o.id} /></div></details>}
  </>;
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-6"><Back href="/admin/courses">Courses XCELL</Back><Suspense fallback={<RelaisLoader />}><Detail params={params} /></Suspense></main>;
}
