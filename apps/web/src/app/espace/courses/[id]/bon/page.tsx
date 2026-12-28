import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, btn } from "@/components/ui";
import { bookedTooLate, getMyOrderForm, MISSING_LABELS, missingMentions, ORDER_FORM_LAW, orderFormRows } from "@/lib/documents/order-form";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { KeepAwake } from "../pancarte/keep-awake";

export const metadata: Metadata = { title: "Bon de commande", robots: { index: false, follow: false } };

const Rows = ({ rows }: { rows: [string, string][] }) => <dl className="grid gap-4">{rows.map(([k, v]) => (
  <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="break-words text-lg font-medium leading-snug tabular-nums">{v}</dd></div>
))}</dl>;

/** À montrer tel quel lors d'un contrôle : gros caractères, écran allumé, mentions dans l'ordre de l'arrêté. */
async function Form({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect(), { id } = await params, f = await getMyOrderForm(driverId, id);
  if (!f) notFound();
  const missing = missingMentions(f), mine = missing.filter((m) => m !== "client" && m !== "clientPhone"), rows = orderFormRows(f);
  return <>
    <KeepAwake />
    {missing.length > 0 && <div role="alert" className="grid gap-2 rounded-2xl bg-accent-soft p-4"><p className="font-medium">Bon incomplet. Il manque {missing.map((m) => MISSING_LABELS[m]).join(", ")}.</p>
      {mine.length > 0 && <Link href={`/espace/en-regle?course=${id}`} className={`${btn.primary} sm:w-fit`}>Compléter ma société</Link>}
      {missing.includes("clientPhone") && <p className="text-sm">Sans téléphone sur le bon, tu dois donner toi-même au contrôleur un moyen de joindre le client.</p>}</div>}
    {bookedTooLate(f) && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-medium">Course enregistrée après l’heure de départ : ce bon ne prouve pas une réservation préalable.</p>}
    <article className="grid gap-7 rounded-2xl border border-line bg-raised p-5 sm:p-8">
      <header><h1 className="text-[2rem] leading-[1.1]">Bon de commande</h1><p className="mt-1 text-lg tabular-nums text-muted">N° {f.reference}</p></header>
      <Rows rows={rows.course.slice(0, 4)} />
      <section aria-label="Client" className="border-t border-hairline pt-6"><Rows rows={rows.client} /></section>
      <section aria-label="Exploitant" className="border-t border-hairline pt-6"><Rows rows={rows.exploitant} /></section>
      <section aria-label="Détails" className="border-t border-hairline pt-6"><Rows rows={rows.course.slice(4)} /></section>
      <p className="text-sm text-muted">{ORDER_FORM_LAW}</p>
    </article>
    <a href={`/espace/courses/${id}/bon/pdf`} className={btn.primary}>Télécharger en PDF</a>
    <p className="text-sm text-muted">L’heure de réservation est celle de l’enregistrement de la course. Personne ne peut la modifier. Télécharge le PDF avant un trajet sans réseau.</p>
  </>;
}

export default async function OrderFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-4 py-6 sm:px-5"><Back href={`/espace/courses/${id}`}>La course</Back><Suspense fallback={<RelaisLoader />}><Form params={params} /></Suspense></main>;
}
