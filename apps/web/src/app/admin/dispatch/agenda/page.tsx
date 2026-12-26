import { Back } from "@/components/ui";
import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { hasFullApp } from "@/lib/pilot-config";
import { TargetOffer } from "./target-offer";
import { ExpiredOffer } from "./expired-offer";
import { getNetworkQuoteComparison } from "@/lib/network-quotes";
import { NetworkQuoteComparison } from "@/components/network-quote-comparison";
import { NetworkQuoteReviewStatus } from "@/components/network-quote-review";
import { NetworkQuoteReviewForm } from "@/components/network-quote-review-form";
import { getNetworkQuoteReview } from "@/lib/network-publication";
import { NetworkQuoteForm } from "./network-quote-form";

export const metadata: Metadata = { title: "Présélection des chauffeurs", robots: { index: false, follow: false } };
const labels = {
  libre: "Aucun conflit détecté",
  absence: "Absence sur le créneau",
  course: "Course déjà prévue sur le créneau",
  occupe: "Occupé à cette heure",
} as const;

const luggageLabels = {
  compatible: "Bagages compatibles",
  insuffisante: "Capacité bagages insuffisante",
  inconnue: "Capacité bagages à confirmer",
  "sans-vehicule": "Bagages non évalués",
} as const;

const availabilityLabels = {
  couverte: "Créneau déclaré compatible",
  partielle: "Créneau déclaré trop court",
  "non-declaree": "Pas de créneau déclaré pour cette course",
} as const;

const categories = { berline: "Berline", van: "Van", premium: "Premium", electrique: "Électrique" } as const;

const offerSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("ready"), commission_bp: z.union([z.literal(0),z.number().int().min(500).max(2000)]), net_cents: z.number().int().positive() }),
  z.object({ state: z.enum(["pending_confirmation", "pending_commission", "already_offered", "unavailable"]) }),
]);

const resultSchema = z.object({
  pickup_at: z.iso.datetime({ offset: true }),
  duration_minutes: z.number().int().nonnegative(),
  estimated: z.boolean(),
  limited: z.boolean(),
  offer: offerSchema,
  pickup_check: z.enum(["localisee", "non-localisee"]),
  requirements: z.object({ category: z.enum(["berline", "van", "premium", "electrique"]), passengers: z.number().int().min(1).max(8), luggage: z.number().int().min(0).max(12) }),
  items: z.array(z.object({
    company: z.string(),
    agenda: z.enum(["libre", "absence", "course", "occupe"]),
    vehicle: z.boolean(),
    documents: z.boolean(),
    pickup_zone: z.enum(["couverte", "hors-zone", "inconnue"]),
    luggage_match: z.enum(["compatible", "insuffisante", "inconnue", "sans-vehicule"]),
    availability: z.enum(["couverte", "partielle", "non-declaree"]),
    options_match: z.boolean(),
    offer_target: z.uuid().optional(),
  })).max(150),
});

const expiredSchema = z.object({
  offer_id: z.uuid(), company: z.string(), expires_at: z.iso.datetime({ offset: true }),
}).nullable();

async function readAgenda(adminId: string, reference: string) {
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`SELECT app.admin_dispatch_agenda(${reference}) AS result, app.admin_expired_dispatch_offer(${reference}) AS expired`,
    ]);
    const result = resultSchema.nullable().parse(rows[0]?.result);
    const expired = expiredSchema.parse(rows[0]?.expired);
    return result ? { kind: "ok", result, expired } as const : { kind: "missing" } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}

export default async function DispatchAgendaPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const adminId = await adminIdOrNotFound();
  const { course } = await searchParams;
  if (typeof course !== "string" || !/^RV-[0-9]{4}-[0-9]{6}$/.test(course)) notFound();
  const [agenda, comparison] = await Promise.all([readAgenda(adminId, course),getNetworkQuoteComparison(adminId,course).catch(()=>null)]);
  const review=comparison?await getNetworkQuoteReview(adminId,course,"private").catch(()=>null):null;
  const targets=agenda.kind==="ok"?agenda.result.items.flatMap(item=>item.offer_target?[{id:item.offer_target,company:item.company}]:[]):[];

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
      <nav className="flex flex-wrap gap-4" aria-label="Retour au dispatch">
        <Back href="/admin/reservations">Réservations web</Back>
        <Link href="/admin/dispatch/suivi" className="font-semibold text-brand underline">Suivi du dispatch</Link>
      </nav>
      <header className="grid gap-2">
        <p className="text-sm font-bold text-brand">Offre interne</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Présélection des chauffeurs</h1>
        <p className="text-sm text-muted">Référence {course}. Une offre ne peut être envoyée qu’après confirmation de la réservation.</p>
      </header>
      {comparison&&<NetworkQuoteComparison data={comparison}/>}
      {review&&<><NetworkQuoteReviewStatus review={review} privateView adminView/><NetworkQuoteReviewForm review={review} reference={course} mode="admin"/></>}
      {comparison&&comparison.state!=="open"&&agenda.kind==="ok"&&agenda.result.offer.state==="ready"&&targets.length>=2&&<NetworkQuoteForm reference={course} targets={targets}/>}
      {agenda.kind === "unavailable" && <p className="rounded-xl bg-accent-soft p-4">Vérification indisponible. Aucun chauffeur n’a été présélectionné. Réessayez plus tard.</p>}
      {agenda.kind === "missing" && <p className="rounded-xl bg-raised p-4">Cette demande n’est ni en attente ni confirmée, ou est en dehors de la période affichée.</p>}
      {agenda.kind === "ok" && (
        <section className="grid gap-3" aria-labelledby="slot">
          <h2 id="slot" className="font-display text-xl font-bold">{formatParis(new Date(agenda.result.pickup_at))}</h2>
          <p>Trajet : {agenda.result.duration_minutes} min{agenda.result.estimated ? " (estimation par défaut)" : ""}, plus 15 min de battement.</p>
          <p className="font-semibold">{categories[agenda.result.requirements.category]} · {agenda.result.requirements.passengers} passager(s) · {agenda.result.requirements.luggage} bagage(s)</p>
          <p className="text-sm text-muted">Contrôles automatiques : agenda, créneau déclaré couvrant le trajet et le battement, véhicule actif déclaré dans la bonne catégorie avec assez de places et de capacité pour les bagages, pièces chauffeur (carte VTC, permis, registre, RC pro) et zone de départ déclarée.</p>
          <p className="text-sm text-muted">Avant d’affecter : confirmer la disponibilité, la destination, le temps d’approche, les bagages hors gabarit et les justificatifs du véhicule.</p>
          {agenda.result.offer.state === "pending_commission" && <p className="rounded-xl bg-accent-soft p-3">Le chauffeur détenteur doit choisir sa commission (y compris 0 %) avant tout envoi d’offre.</p>}
          {agenda.result.offer.state === "pending_confirmation" && <p className="rounded-xl bg-raised p-3">Demande non confirmée : tu peux vérifier les chauffeurs, mais pas leur envoyer d’offre.</p>}
          {agenda.expired && <ExpiredOffer reference={course} offerId={agenda.expired.offer_id}
            company={agenda.expired.company} expiresAt={agenda.expired.expires_at} />}
          {agenda.result.offer.state === "already_offered" && !agenda.expired && <p role="status" className="rounded-xl bg-brand-soft p-3">Cette course a déjà une offre ouverte ou acceptée. Une seconde offre ne peut pas être envoyée.</p>}
          {agenda.result.offer.state === "unavailable" && <p className="rounded-xl bg-accent-soft p-3">L’offre n’est pas disponible pour cette réservation : vérifie le délai, le prix et le chauffeur détenteur.</p>}
          {agenda.result.offer.state === "ready" && !agenda.result.items.some((item) => item.offer_target) && (
            <p className="rounded-xl bg-accent-soft p-3"><strong>Aucun chauffeur ne remplit tous les critères.</strong> Traitez cette course manuellement ; aucune offre n’a été envoyée.</p>
          )}
          {agenda.result.pickup_check === "non-localisee" && <p className="rounded-xl bg-accent-soft p-3">Le départ n’a pas pu être localisé. Confirmez la zone avant toute suite.</p>}
          {agenda.result.limited && <p className="rounded-xl bg-accent-soft p-3">Liste partielle : seuls 150 chauffeurs ont été vérifiés.</p>}
          {agenda.result.items.length ? (
            <ul className="grid gap-2">
              {agenda.result.items.map(({ company, agenda: status, vehicle, documents, pickup_zone: zone, luggage_match: luggage, availability, options_match: options, offer_target: target }, index) => {
                const shortlist = status === "libre" && vehicle && documents && zone === "couverte" && luggage === "compatible" && availability === "couverte" && options;
                return (
                  <li key={index} className={`grid gap-2 rounded-xl border border-line p-3 ${shortlist ? "bg-brand-soft" : "bg-raised"}`}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <strong className="min-w-0 break-words">{company}</strong>
                      <span className="text-sm font-semibold">{shortlist ? "À examiner en priorité" : "Non présélectionné"}</span>
                    </div>
                    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <li>{labels[status]}</li>
                      <li>{availabilityLabels[availability]}</li>
                      <li>{vehicle ? "Véhicule et places compatibles" : "Pas de véhicule actif adapté"}</li>
                      <li>{luggageLabels[luggage]}</li>
                      <li>{zone === "couverte" ? "Zone de départ couverte" : zone === "hors-zone" ? "Départ hors zone déclarée" : "Zone de départ à confirmer"}</li>
                      <li>{options ? "Options compatibles" : "Option demandée non proposée"}</li>
                      <li>{documents ? "Pièces chauffeur à jour" : "Pièces chauffeur à vérifier"}</li>
                    </ul>
                    {target && comparison?.state!=="open" && !comparison?.has_final_consent && !review?.consented_at && agenda.result.offer.state === "ready" && (
                      <TargetOffer reference={course} driver={target} company={company}
                        commission={agenda.result.offer.commission_bp} net={agenda.result.offer.net_cents} />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : <p>Aucun chauffeur vérifié à comparer.</p>}
        </section>
      )}
    </main>
  );
}
