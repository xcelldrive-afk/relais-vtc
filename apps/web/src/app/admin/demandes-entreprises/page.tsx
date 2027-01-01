import { Back, btn, SearchForm, Tabs } from "@/components/ui";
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
const rowSchema = z.object({
  id: z.uuid(), org: z.uuid(), company: z.string(), center: z.string(),
  pickup: z.string(), dropoff: z.string(), date: z.string(), passengers: z.number().int().min(1).max(8),
  past: z.boolean(), seen: z.boolean(), traveller: z.string().nullish(),
  booking: z.object({ id: z.uuid(), reference: z.string(), status: z.string() }).nullish(),
  quote: z.object({ amount: z.number().int().min(1).max(10000000), expires: z.string(), version: z.uuid(), published: z.boolean().optional(), response: z.enum(["proceed","decline"]).nullish() }).nullable().optional(),
});
const queueSchema = z.array(rowSchema).max(51);
const pagedSchema = z.object({
  rows: z.array(rowSchema.extend({group:z.enum(queueGroups)})).max(50),
  counts: z.object({all:z.number().int().nonnegative(),action:z.number().int().nonnegative(),waiting:z.number().int().nonnegative(),history:z.number().int().nonnegative()}),
  page: z.number().int().min(1).max(1000000),
});
const basePath = "/admin/demandes-entreprises";
function queueHref(view:QueueFilter, q:string, page=1) {
  const query = new URLSearchParams();
  if (view !== "all") query.set("vue",view);
  if (q) query.set("q",q);
  if (page > 1) query.set("page",String(page));
  return query.size ? `${basePath}?${query}` : basePath;
}

export default async function BusinessOpsQueue({ searchParams }: { searchParams: Promise<{ vue?: string | string[]; q?: string | string[]; page?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const admin = await adminIdOrNotFound();
  const params = await searchParams;
  const filter = parseQueueFilter(params.vue);
  const search = typeof params.q === "string" ? params.q.trim().slice(0,80) : "";
  const requestedPage = typeof params.page === "string" && /^[1-9]\d{0,6}$/.test(params.page) && Number(params.page)<=1000000 ? Number(params.page) : 1;
  const nowParis = toParisLocal(new Date());
  let paged: z.infer<typeof pagedSchema> | null = null;
  let legacy: z.infer<typeof queueSchema> | null = null;
  try {
    const [rows] = await withUser(admin, (sql) => [
      sql`SELECT app.admin_business_ops_queue_page(${filter}::text,${search}::text,${requestedPage}::integer) AS data`,
    ]);
    paged = pagedSchema.parse(rows[0]?.data);
  } catch (error) {
    // Seule l'absence de la nouvelle fonction autorise le repli, pas une panne SQL ou un refus d'accès.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "42883") {
      legacy = await withUser(admin, (sql) => [
        sql`SELECT app.admin_business_ops_queue() AS data`,
      ]).then(([rows]) => queueSchema.parse(rows[0]?.data)).catch(() => null);
    }
  }
  const groups: Record<QueueGroup,z.infer<typeof rowSchema>[]> = paged
    ? {action:paged.rows.filter(row=>row.group==="action"),waiting:paged.rows.filter(row=>row.group==="waiting"),history:paged.rows.filter(row=>row.group==="history")}
    : groupBusinessQueue(legacy?.slice(0,50) ?? [], nowParis);
  const counts = paged?.counts ?? {all:Math.min(legacy?.length??0,50),action:groups.action.length,waiting:groups.waiting.length,history:groups.history.length};
  const page = paged?.page ?? 1;
  const pages = Math.max(1,Math.ceil(counts[filter]/50));
  const visibleGroups: readonly QueueGroup[] = filter === "all" ? queueGroups : [filter];
  return <main className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:px-8 sm:py-10">
    <Back href="/admin">Administration</Back>
    <header className="grid gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Demandes entreprises</h1>
      <p className="max-w-prose text-muted">Suis les demandes transmises et les réponses aux devis. Quand une société demande de poursuivre, crée la course ici.</p>
    </header>
    {!paged && !legacy ? <p role="status">Impossible de charger la file pour le moment.</p> : <>
        {legacy && <p role="status" className="rounded-lg border border-line p-3 text-sm text-muted">
          Recherche globale indisponible : la mise à jour de la base n’est pas encore installée. Les filtres et compteurs portent seulement sur les 50 demandes chargées.
        </p>}
        {paged && <div className="grid gap-2">
          <SearchForm id="business-ops-search" label="Rechercher une société, un centre de coûts, un trajet ou une référence" placeholder="Société, trajet, référence…" defaultValue={search} hidden={filter==="all"?{}:{vue:filter}} action={basePath} />
          {search && <Link href={queueHref(filter,"")} className={btn.quiet+" w-fit"}>Effacer la recherche</Link>}
        </div>}
        <Tabs label="Filtrer les demandes entreprises" items={filters.map(view => ({ href:queueHref(view,paged?search:""),
          name:labels[view], count:counts[view], active:filter===view }))} />
        {visibleGroups.every(group => !groups[group].length) && <p role="status">{search && paged ? "Aucune demande ne correspond à cette recherche dans cette vue." : "Aucune demande dans cette vue."}</p>}
        {paged && counts[filter]>0 && <p role="status" className="text-sm text-muted">{counts[filter]} demande{counts[filter]>1?"s":""} · Page {page} sur {pages}</p>}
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
        {paged && pages>1 && <nav aria-label="Pagination des demandes entreprises" className="flex flex-wrap items-center justify-between gap-3">
          {page>1?<Link href={queueHref(filter,search,page-1)} className={btn.secondary}>Précédente</Link>:<span />}
          {page<pages?<Link href={queueHref(filter,search,page+1)} className={btn.secondary}>Suivante</Link>:<span />}
        </nav>}
      </>}
  </main>;
}
