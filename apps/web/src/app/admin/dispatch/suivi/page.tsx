import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Suivi du dispatch", robots: { index: false, follow: false } };
const path = "/admin/dispatch/suivi";
const filters = [
  ["action", "À traiter"], ["attente", "Offres en attente"], ["toutes", "Toutes"],
] as const;
type Filter = (typeof filters)[number][0];
const labels = {
  commission_attente: "Choix de commission attendu",
  sans_offre: "Aucune offre",
  attente: "En attente du chauffeur",
  expiree: "Offre expirée à clôturer",
  reproposer: "À reproposer",
  partage_existant: "Partage hors dispatch à vérifier",
} as const;

const resultSchema = z.object({
  counts: z.object({ action: z.number().int().nonnegative(), attente: z.number().int().nonnegative(), toutes: z.number().int().nonnegative() }),
  items: z.array(z.object({
    reference: z.string().regex(/^RV-[0-9]{4}-[0-9]{6}$/),
    pickup_at: z.iso.datetime({ offset: true }),
    status: z.enum(["commission_attente", "sans_offre", "attente", "expiree", "reproposer", "partage_existant"]),
    urgent: z.boolean(),
    network_requested:z.boolean().optional(),
    expires_at: z.iso.datetime({ offset: true }).nullable(),
  })).max(50),
});

async function readQueue(adminId: string, filter: Filter, page: number) {
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`SELECT app.admin_dispatch_queue(${filter}, ${page}::int) AS data`,
    ]);
    return resultSchema.parse(rows[0]?.data);
  } catch {
    return null;
  }
}

const href = (filter: Filter, page = 1) => `${path}?vue=${filter}${page > 1 ? `&page=${page}` : ""}`;

export default async function DispatchQueuePage({ searchParams }: { searchParams: Promise<{ vue?: string | string[]; page?: string | string[] }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const id = await adminIdOrNotFound();
  const params = await searchParams;
  const filter = filters.find(([key]) => params.vue === key)?.[0] ?? "action";
  const page = typeof params.page === "string" && /^[1-9][0-9]{0,3}$/.test(params.page) ? Number(params.page) : 1;
  const queue = await readQueue(id, filter, page);
  const maxPage = queue ? Math.max(1, Math.min(9999, Math.ceil(queue.counts[filter] / 50))) : 1;

  return (
    <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
      <Link href="/admin" className="w-fit font-semibold text-brand underline">← Administration</Link>
      <header className="grid gap-2">
        <p className="text-sm font-bold text-brand">Pilote · Lecture seule</p>
        <h1 className="font-display text-3xl font-bold">Suivi du dispatch</h1>
        <p className="text-muted">Réservations web confirmées des sept prochains jours, sans chauffeur affecté ou déjà suivies par le dispatch sans acceptation. Les départs dans l’heure sont à traiter manuellement.</p>
      </header>
      <Link href="/admin/dispatch/vigilance" className="flex min-h-12 flex-col justify-center rounded-2xl border border-brand/20 bg-brand-soft px-4 py-3 font-semibold text-brand"><span>Vigilance dispatch →</span><span className="text-sm font-normal text-ink">Départs passés, offres et attributions à vérifier.</span></Link>
      {!queue ? (
        <p className="rounded-xl bg-accent-soft p-4">Impossible de vérifier les courses à traiter. Réessayez dans un instant.</p>
      ) : (
        <>
          <nav aria-label="Filtrer les courses" className="grid grid-cols-3 gap-2">
            {filters.map(([key, label]) => (
              <Link key={key} href={href(key)} aria-current={filter === key ? "page" : undefined}
                className={`grid min-h-16 content-center gap-1 rounded-xl border p-2 text-sm font-semibold ${filter === key ? "border-brand bg-brand-soft text-brand" : "border-line bg-raised"}`}>
                {label}<strong className="text-base tabular-nums">{queue.counts[key]}</strong>
              </Link>
            ))}
          </nav>
          {queue.items.length ? (
            <ul className="grid gap-3">
              {queue.items.map((ride) => (
                <li key={ride.reference} className={`grid gap-2 rounded-xl border border-line p-4 sm:grid-cols-[1fr_auto] ${ride.urgent ? "bg-accent-soft" : "bg-raised"}`}>
                  <div className="grid gap-1">
                    <p className="font-semibold">{ride.reference} · {formatParis(new Date(ride.pickup_at))}</p>
                    <p>{ride.urgent ? <strong>Départ dans l’heure · </strong> : null}{labels[ride.status]}{ride.network_requested && <strong> · Réseau demandé par le passager</strong>}</p>
                    {ride.expires_at && <p className="text-sm text-muted">Échéance de l’offre : {formatParis(new Date(ride.expires_at))}</p>}
                  </div>
                  <Link href={`/admin/dispatch/agenda?course=${encodeURIComponent(ride.reference)}`}
                    className="inline-flex min-h-11 items-center self-center font-semibold text-brand underline">
                    {ride.status === "expiree" ? "Ouvrir l’offre expirée" : ride.status === "sans_offre" || ride.status === "reproposer" ? "Vérifier les chauffeurs" : "Ouvrir la course"}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-line bg-raised p-4">
              {page > maxPage ? <>Page vide. <Link href={href(filter)} className="font-semibold text-brand underline">Revenir à la première page</Link>.</> : "Aucune course dans cette vue."}
            </p>
          )}
          {maxPage > 1 && page <= maxPage && (
            <nav aria-label="Pages du suivi" className="flex flex-wrap items-center justify-between gap-2">
              {page > 1 && <Link href={href(filter, page - 1)} className="inline-flex min-h-11 items-center underline">Page précédente</Link>}
              <span className="text-sm text-muted">Page {page} sur {maxPage}</span>
              {page < maxPage && <Link href={href(filter, page + 1)} className="inline-flex min-h-11 items-center underline">Page suivante</Link>}
            </nav>
          )}
        </>
      )}
    </main>
  );
}
