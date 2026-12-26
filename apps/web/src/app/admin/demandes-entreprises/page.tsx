import { Back, btn, Tabs } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatEuros, toParisLocal } from "@relais/shared";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { hasFullApp } from "@/lib/pilot-config";
import { RequestSummary } from "./request-summary";
import { BookForm } from "./book-form";
import { PublishForm, QuoteForm, SeenForm } from "./form";
import { groupBusinessQueue, parseQueueFilter, type QueueFilter, type QueueGroup } from "./queue";

const labels: Record<QueueFilter,string> = { all: "Toutes", action: "À traiter", waiting: "En attente", history: "Historique" };
const filters = ["all","action","waiting","history"] as const;
const queueGroups = ["action","waiting","history"] as const;

export const metadata: Metadata = { title: "Demandes entreprises", robots: { index: false, follow: false } };
const queueSchema = z.array(z.object({
  id: z.uuid(), org: z.uuid(), company: z.string(), center: z.string(),
  pickup: z.string(), dropoff: z.string(), date: z.string(), passengers: z.number().int().min(1).max(8),
  past: z.boolean(), seen: z.boolean(), traveller: z.string().nullish(),
  booking: z.object({ id: z.uuid(), reference: z.string(), status: z.string() }).nullish(),
  quote: z.object({ amount: z.number().int().min(1).max(10000000), expires: z.string(), version: z.uuid(), published: z.boolean().optional(), response: z.enum(["proceed","decline"]).nullish() }).nullable().optional(),
})).max(51);

export default async function BusinessOpsQueue({ searchParams }: { searchParams: Promise<{ vue?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const queue = await withUser(admin, (sql) => [
    sql`SELECT app.admin_business_ops_queue() AS data`,
  ]).then(([rows]) => queueSchema.parse(rows[0]?.data)).catch(() => null);
  const nowParis = toParisLocal(new Date());
  const filter = parseQueueFilter((await searchParams).vue);
  const groups = groupBusinessQueue(queue?.slice(0,50) ?? [], nowParis);
  const visibleGroups: readonly QueueGroup[] = filter === "all" ? queueGroups : [filter];
  return <main className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:px-8 sm:py-10">
    <Back href="/admin">Administration</Back>
    <header className="grid gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Demandes entreprises</h1>
      <p className="max-w-prose text-muted">Suis les demandes transmises et les réponses aux devis. Quand une société demande de poursuivre, crée la course ici.</p>
    </header>
    {queue === null ? <p role="status">Impossible de charger la file pour le moment.</p> : queue.length === 0 ?
      <p>Aucune demande transmise.</p> : <>
        {queue.length > 50 && <p role="status" className="rounded-lg border border-line p-3 text-sm text-muted">
          Plus de 50 demandes reçues. Les filtres et compteurs portent seulement sur les 50 demandes chargées.
        </p>}
        <Tabs label="Filtrer les demandes entreprises" items={filters.map(view => ({ href: view === "all" ? "/admin/demandes-entreprises" : `/admin/demandes-entreprises?vue=${view}`,
          name: labels[view], count: view === "all" ? Math.min(queue.length,50) : groups[view].length, active: filter === view }))} />
        {visibleGroups.every(group => !groups[group].length) && <p role="status">Aucune demande dans cette vue.</p>}
        {visibleGroups.filter(group => groups[group].length > 0).map(group => <section key={group} className="grid gap-3">
          <h2 className="text-xl font-bold">{labels[group]}</h2>
          <ul className="grid gap-3">
          {groups[group].map(d => <li key={d.org + d.id} className="grid gap-4 rounded-2xl border border-line bg-raised p-4 sm:p-6">
            <RequestSummary request={d} nowParis={nowParis} />
            {d.booking && <Link href={`/espace/courses/${d.booking.id}`} className={btn.secondary}>Ouvrir la course {d.booking.reference}</Link>}
            {!d.booking && !d.past && d.quote?.response === "proceed" && (d.traveller
              ? <BookForm org={d.org} id={d.id} pickup={d.pickup} dropoff={d.dropoff} passengers={d.passengers} price={formatEuros(d.quote.amount)} />
              : <p className="rounded-xl bg-accent-soft p-3 text-sm">Le nom du voyageur manque. La société le renseigne dans son espace, puis tu pourras créer la course.</p>)}
            {!d.past && d.quote?.published === false && <PublishForm key={d.quote.version} org={d.org} id={d.id} quote={d.quote} />}
            {!d.past && !d.quote?.published && <QuoteForm org={d.org} id={d.id} quote={d.quote ?? null} />}
            {!d.seen && !d.booking && d.quote?.response !== "proceed" && <SeenForm org={d.org} id={d.id} />}
          </li>)}
          </ul>
        </section>)}
      </>}
  </main>;
}
