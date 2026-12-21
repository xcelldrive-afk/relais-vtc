import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { PublishForm, QuoteForm, SeenForm } from "./form";

export const metadata: Metadata = { title: "Demandes entreprises", robots: { index: false, follow: false } };
const queueSchema = z.array(z.object({
  id: z.uuid(), org: z.uuid(), company: z.string(), center: z.string(),
  pickup: z.string(), dropoff: z.string(), date: z.string(), passengers: z.number().int().min(1).max(8),
  past: z.boolean(), seen: z.boolean(),
  quote: z.object({ amount: z.number().int().min(1).max(10000000), expires: z.string(), version: z.uuid(), published: z.boolean().optional(), response: z.enum(["proceed","decline"]).nullish() }).nullable().optional(),
})).max(51);

export default async function BusinessOpsQueue() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const queue = await withUser(admin, (sql) => [
    sql`SELECT app.admin_business_ops_queue() AS data`,
  ]).then(([rows]) => queueSchema.parse(rows[0]?.data)).catch(() => null);
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    <Link href="/admin" className="text-sm font-bold text-brand hover:underline">← Administration</Link>
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · Administration</p>
      <h1 className="font-display text-3xl font-bold">Demandes entreprises</h1>
      <p className="text-muted">Seules les demandes transmises par un référent apparaissent ici. Les marquer comme vues ne confirme ni trajet, ni tarif, ni chauffeur.</p>
    </header>
    {queue === null ? <p role="status">Impossible de charger la file pour le moment.</p> : queue.length === 0 ?
      <p>Aucune demande transmise.</p> : <>
        {queue.length > 50 && <p className="text-sm text-muted">50 demandes affichées, celles à lire en premier.</p>}
        <ul className="grid gap-3">
          {queue.slice(0,50).map(d => <li key={d.org + d.id} className="grid gap-2 rounded-xl border border-line bg-raised p-4">
            <p className="text-sm font-bold text-brand">{d.seen ? "Vue" : "À lire"}{d.past ? " · Départ passé" : ""}</p>
            <h2 className="break-words text-lg font-bold">{d.company} · {d.center}</h2>
            <p className="break-words">{d.pickup} → {d.dropoff}</p>
            <p className="text-sm text-muted">{d.date.slice(0,10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""}</p>
            {!d.seen && <SeenForm org={d.org} id={d.id} />}
            {d.quote && <p className="text-sm font-bold">{d.quote.published ? "Devis présenté" : "Brouillon interne"} : {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(d.quote.amount/100)}</p>}
            {d.quote?.published && <p className="text-sm text-muted">{d.quote.response === "proceed" ? "Poursuite demandée par le référent" : d.quote.response === "decline" ? "Devis décliné par le référent" : "Aucune réponse du référent"}</p>}
            {!d.past && d.quote?.published === false && <PublishForm key={d.quote.version} org={d.org} id={d.id} quote={d.quote} />}
            {!d.past && !d.quote?.published && <QuoteForm org={d.org} id={d.id} quote={d.quote ?? null} />}
          </li>)}
        </ul>
      </>}
  </main>;
}
