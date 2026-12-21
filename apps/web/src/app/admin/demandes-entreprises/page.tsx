import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { toParisLocal } from "@relais/shared";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { PublishForm, QuoteForm, SeenForm } from "./form";
import { groupBusinessQueue, parseQueueFilter, type QueueFilter, type QueueGroup } from "./queue";

const labels: Record<QueueFilter,string> = { all: "Toutes", action: "À traiter", waiting: "En attente", history: "Historique" };
const filters = ["all","action","waiting","history"] as const;
const queueGroups = ["action","waiting","history"] as const;

export const metadata: Metadata = { title: "Demandes entreprises", robots: { index: false, follow: false } };
const queueSchema = z.array(z.object({
  id: z.uuid(), org: z.uuid(), company: z.string(), center: z.string(),
  pickup: z.string(), dropoff: z.string(), date: z.string(), passengers: z.number().int().min(1).max(8),
  past: z.boolean(), seen: z.boolean(),
  quote: z.object({ amount: z.number().int().min(1).max(10000000), expires: z.string(), version: z.uuid(), published: z.boolean().optional(), response: z.enum(["proceed","decline"]).nullish() }).nullable().optional(),
})).max(51);

export default async function BusinessOpsQueue({ searchParams }: { searchParams: Promise<{ vue?: string | string[] }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const queue = await withUser(admin, (sql) => [
    sql`SELECT app.admin_business_ops_queue() AS data`,
  ]).then(([rows]) => queueSchema.parse(rows[0]?.data)).catch(() => null);
  const nowParis = toParisLocal(new Date());
  const filter = parseQueueFilter((await searchParams).vue);
  const groups = groupBusinessQueue(queue?.slice(0,50) ?? [], nowParis);
  const visibleGroups: readonly QueueGroup[] = filter === "all" ? queueGroups : [filter];
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    <Link href="/admin" className="text-sm font-bold text-brand hover:underline">← Administration</Link>
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · Administration</p>
      <h1 className="font-display text-3xl font-bold">Demandes entreprises</h1>
      <p className="text-muted">Seules les demandes transmises par un référent apparaissent ici. Les marquer comme vues ne confirme ni trajet, ni tarif, ni chauffeur.</p>
    </header>
    {queue === null ? <p role="status">Impossible de charger la file pour le moment.</p> : queue.length === 0 ?
      <p>Aucune demande transmise.</p> : <>
        {queue.length > 50 && <p role="status" className="rounded-lg border border-line p-3 text-sm text-muted">
          Plus de 50 demandes reçues. Les filtres et compteurs portent seulement sur les 50 demandes chargées.
        </p>}
        <nav aria-label="Filtrer les demandes entreprises" className="flex flex-wrap gap-2">
          {filters.map(view => <Link key={view} aria-current={filter === view ? "page" : undefined}
            className={`rounded-lg border px-3 py-2 text-sm font-bold ${filter === view ? "border-brand text-brand bg-raised" : "border-line"}`}
            href={view === "all" ? "/admin/demandes-entreprises" : `/admin/demandes-entreprises?vue=${view}`}>
            {labels[view]} ({view === "all" ? Math.min(queue.length,50) : groups[view].length})
          </Link>)}
        </nav>
        {visibleGroups.every(group => !groups[group].length) && <p role="status">Aucune demande dans cette vue.</p>}
        {visibleGroups.filter(group => groups[group].length > 0).map(group => <section key={group} className="grid gap-3">
          <h2 className="text-xl font-bold">{labels[group]}</h2>
          <ul className="grid gap-3">
          {groups[group].map(d => <li key={d.org + d.id} className="grid gap-2 rounded-xl border border-line bg-raised p-4">
            <p className="text-sm font-bold text-brand">{d.seen ? "Vue" : "À lire"}{d.past ? " · Départ passé" : ""}</p>
            <h3 className="break-words text-lg font-bold">{d.company} · {d.center}</h3>
            <p className="break-words">{d.pickup} → {d.dropoff}</p>
            <p className="text-sm text-muted">{d.date.slice(0,10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""}</p>
            {!d.seen && <SeenForm org={d.org} id={d.id} />}
            {d.quote && <p className="text-sm font-bold">{d.quote.published ? "Devis présenté" : "Brouillon interne"} : {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(d.quote.amount/100)}</p>}
            {d.quote?.published && <p className="text-sm text-muted">{d.quote.response === "proceed" ? "Poursuite demandée par le référent" : d.quote.response === "decline" ? "Devis décliné par le référent" : "Aucune réponse du référent"}</p>}
            {d.quote?.published && d.quote.expires <= nowParis && <p className="text-sm font-bold">Devis expiré{d.quote.response === "proceed" && !d.past ? " : vérifier les conditions avant de poursuivre." : "."}</p>}
            {!d.past && d.quote?.published === false && <PublishForm key={d.quote.version} org={d.org} id={d.id} quote={d.quote} />}
            {!d.past && !d.quote?.published && <QuoteForm org={d.org} id={d.id} quote={d.quote ?? null} />}
          </li>)}
          </ul>
        </section>)}
      </>}
  </main>;
}
