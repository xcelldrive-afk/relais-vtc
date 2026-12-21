import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { DraftForm, QuoteResponseForm, ReviewForm } from "./form";

export const metadata: Metadata = { title: "Brouillons de réservation", robots: { index: false, follow: false } };
const memberSchema = z.array(z.object({ name: z.string(), role: z.enum(["manager", "booker"]) })).max(1);
const centerSchema = z.object({ id: z.uuid(), code: z.string(), label: z.string() });
const statusLabels = {
  draft: "Brouillon", submitted: "À valider", needs_changes: "À corriger", approved: "Validé en interne",
} as const;
const draftSchema = z.object({
  id: z.uuid(), center_id: z.uuid(), code: z.string(), date: z.string(), pickup: z.string(),
  dropoff: z.string(), passengers: z.number().int().min(1).max(8), archived: z.boolean(),
  approval_state: z.enum(["draft","submitted","needs_changes","approved"]), review_version: z.uuid(), review_note: z.string().nullable(),
  ops_sent: z.boolean(), ops_seen: z.boolean(),
  quote_amount: z.number().int().min(1).max(10000000).nullable(), quote_expires: z.string().nullable(), quote_expired: z.boolean().nullable(), quote_response: z.enum(["proceed","decline"]).nullable(),
});

export default async function BusinessDraftsPage({ params }: { params: Promise<{ org: string }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (!user.emailVerified) redirect("/entreprises");
  const { org } = await params;
  if (!z.uuid().safeParse(org).success) notFound();

  const data = await withUser(user.id, (sql) => [
    sql`SELECT o.name,m.role FROM app.business_orgs o JOIN app.business_members m ON m.org_id=o.id
      WHERE o.id=${org}::uuid AND m.user_id=${user.id}`,
    sql`SELECT id,code,label FROM app.business_cost_centers WHERE org_id=${org}::uuid AND archived_at IS NULL ORDER BY code`,
    sql`SELECT d.id,d.center_id,c.code,c.archived_at IS NOT NULL AS archived,
      to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI') AS date,d.pickup,d.dropoff,d.passengers, d.approval_state, d.review_version, d.review_note, d.ops_sent_at IS NOT NULL AS ops_sent, d.ops_seen_at IS NOT NULL AS ops_seen,
      q.amount_cents AS quote_amount,q.expires AS quote_expires,q.expired AS quote_expired,r.response AS quote_response
      FROM app.business_ride_drafts d JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
      LEFT JOIN LATERAL app.business_visible_quote(d.org_id,d.id) q ON true
      LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id
      WHERE d.org_id=${org}::uuid ORDER BY (d.approval_state='submitted') DESC, d.updated_at DESC,d.id LIMIT 51`,
  ]).then(([members, centers, drafts]) => ({
    member: memberSchema.parse(members)[0],
    centers: z.array(centerSchema).parse(centers),
    drafts: z.array(draftSchema).parse(drafts),
  })).catch(() => null);

  const back = <Link href="/entreprises" className="text-sm font-bold text-brand hover:underline">← Mes entreprises</Link>;
  if (!data) return <main className="mx-auto grid max-w-2xl gap-4 px-5 py-8">
    {back}<h1 className="text-2xl font-bold">Brouillons de réservation</h1>
    <p role="status">Impossible de charger cet espace pour le moment.</p>
  </main>;
  if (!data.member) notFound();
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    {back}
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · {data.member.name}</p>
      <h1 className="font-display text-3xl font-bold">Brouillons de réservation</h1>
      <p className="text-muted">Prépare un déplacement sans le réserver. Aucun chauffeur n’est prévenu et aucun paiement n’est demandé.</p>
    </header>
    <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">Nouveau brouillon</h2>
      {data.centers.length ? <DraftForm org={org} centers={data.centers} /> : <p>
        Un centre de coûts actif est nécessaire. <Link className="font-bold text-brand underline"
          href={`/entreprises/${org}/centres-de-couts`}>Ouvrir les centres de coûts</Link>.
      </p>}
    </section>
    <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">{data.member.role === "manager" ? "Brouillons de l’entreprise" : "Mes brouillons"}</h2>
      {data.drafts.length > 50 && <p className="text-sm text-muted">50 demandes affichées, celles à valider en premier.</p>}
      {!data.drafts.length ? <p>Aucun brouillon enregistré.</p> : <ul className="grid gap-2">
        {data.drafts.slice(0, 50).map(d => <li key={d.id} className="grid gap-2 rounded-xl bg-sunken p-3">
          <p className="text-sm font-bold text-brand">{d.ops_seen ? "Vue par Relais VTC" : d.ops_sent ? "Transmise à Relais VTC" : statusLabels[d.approval_state]}</p>
          <p className="break-words font-bold">{d.pickup} → {d.dropoff}</p>
          <p className="text-sm text-muted">{d.date.slice(0, 10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""} · {d.code}{d.archived ? " (archivé)" : ""}</p>
          {d.quote_amount !== null && d.quote_expires && <div className="rounded-lg border border-line bg-raised p-3 text-sm">
            <p className="font-bold">{d.quote_expired ? "Devis expiré" : "Devis proposé"} · {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(d.quote_amount/100)} TTC</p>
            <p className="text-muted">Échéance : {d.quote_expires.slice(0,10).split("-").reverse().join("/")} à {d.quote_expires.slice(11)} (Paris).</p>
            {d.quote_response && <p className="mt-2 font-bold">{d.quote_response === "proceed" ? "Poursuite demandée à Relais VTC" : "Devis décliné"}</p>}
            {!d.quote_response && !d.quote_expired && !d.archived && data.member?.role === "manager" &&
              <QuoteResponseForm org={org} id={d.id} />}
          </div>}
          {d.review_note !== null && <p className="break-words text-sm"><strong>À corriger :</strong> {d.review_note}</p>}
          {d.approval_state === "approved" && <p className="text-sm text-muted">Trajet non réservé. Aucun chauffeur ni paiement engagé.</p>}
          {d.approval_state === "approved" && !d.ops_sent && !d.archived && data.member?.role === "manager" &&
            <ReviewForm key={d.review_version + "send"} org={org} id={d.id} version={d.review_version} transition="send" />}
          {data.centers.length > 0 && (d.approval_state === "draft" || d.approval_state === "needs_changes") && <details>
            <summary className="mb-3 cursor-pointer text-sm font-bold text-brand">Modifier ce brouillon</summary>
            <DraftForm org={org} centers={data.centers} draft={d} />
          </details>}
          {(d.approval_state === "draft" || d.approval_state === "needs_changes") && !d.archived &&
            <ReviewForm key={d.review_version + "submit"} org={org} id={d.id} version={d.review_version} transition="submit" />}
          {d.approval_state === "submitted" && data.member?.role === "manager" && <div className="grid gap-3">
            <ReviewForm key={d.review_version + "approve"} org={org} id={d.id} version={d.review_version} transition="approve" />
            <details>
              <summary className="mb-3 cursor-pointer text-sm font-bold text-brand">Demander une correction</summary>
              <ReviewForm key={d.review_version + "return"} org={org} id={d.id} version={d.review_version} transition="return" />
            </details>
          </div>}
        </li>)}
      </ul>}
    </section>
  </main>;
}
