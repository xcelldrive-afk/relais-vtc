import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { cache } from "react";
import { hubPrefill } from "@/lib/hub-prefill";
import { publicPage } from "@/lib/seo";
import { photoUrl } from "@/lib/vehicles/photos";
import { normalizePartnerCode } from "@/lib/partners";
import { getPublicDriver, getPublicPartner, getSlugRedirect } from "@/lib/public-booking";
import { getPublicReviews } from "@/lib/reviews";
import { isDriverPilot,isPilotAccountBookingEnabled } from "@/lib/pilot-config";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import {bookingContactPrefill,type BookingContactPrefill} from "@/lib/booking-contact";
import { passengerClientLink } from "@/lib/client-links";
import { RequestForm } from "./request-form";

export const dynamic = "force-dynamic";

const load = cache((slug: string) => getPublicDriver(slug));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return { title: "Chauffeur introuvable", robots: { index: false } };
  const where = d.city ? ` à ${d.city}` : "";
  return publicPage({
    title: `${d.company} — chauffeur VTC${where}, réservation en ligne`,
    description: `Réservez votre course avec ${d.company}, chauffeur VTC${where}. Prix du trajet affiché avant l'envoi de votre demande. Confirmation par le chauffeur.`,
    path: `/${d.slug}`,
  });
}

export default async function DriverPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string | string[]; o?: string | string[]; vers?: string | string[]; depuis?: string | string[]; compte?: string | string[] }> }) {
  const { slug } = await params;
  const d = await load(slug);
  const sp = await searchParams;
  let accountBooking = isDriverPilot(process.env) && sp.compte === "1";
  let historyBooking=false;
  let initialContact:BookingContactPrefill|undefined;
  if(isPilotAccountBookingEnabled(process.env)&&!accountBooking){
    const sessionUser=await getCurrentUser();
    if(sessionUser){
      const identity=passengerIdentity(sessionUser);
      if(!identity)redirect("/passager");
      const link=await passengerClientLink(identity.id);
      if(link){if(!d||link.slug!==d.slug)redirect("/reserver");accountBooking=true;}
      else{historyBooking=true;initialContact=bookingContactPrefill(identity,sessionUser.name);}
    }
  }
  if (accountBooking) {
    const sessionUser=await getCurrentUser();
    const user = passengerIdentity(sessionUser);
    if (!user) redirect("/passager");
    const link = await passengerClientLink(user.id).catch(()=>null);
    if (!d || link?.slug !== d.slug) redirect("/passager");
    initialContact=bookingContactPrefill(user,sessionUser?.name);
  }
  const raw = sp.p;
  const prefill = hubPrefill(sp);
  if (!d) {
    // Ancien lien d'un chauffeur : redirection permanente vers son lien actuel (le code partenaire suit).
    const to = await getSlugRedirect(slug);
    if (to) {
      const code = normalizePartnerCode(Array.isArray(raw) ? raw[0] : raw);
      permanentRedirect(`/${to}${code ? `?p=${code}` : ""}`);
    }
    notFound();
  }
  const code = normalizePartnerCode(Array.isArray(raw) ? raw[0] : raw);
  const partner = code ? await getPublicPartner(d.slug, code) : null;
  const [photo, reviews] = await Promise.all([photoUrl(d.photoKey).catch(() => null), getPublicReviews(d.slug)]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TaxiService",
    name: d.company,
    provider: { "@type": "LocalBusiness", name: d.company, ...(d.city ? { address: { "@type": "PostalAddress", addressLocality: d.city, addressCountry: "FR" } } : {}) },
    ...(d.city ? { areaServed: d.city } : {}),
  };
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-12 pt-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="flex flex-col gap-1 rounded-2xl bg-deep p-5 text-surface">
        <p className="text-xs font-semibold text-brand-soft">Chauffeur VTC{d.city ? ` · ${d.city}` : ""}</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{d.company}</h1>
        {d.vehicleLabel && (
          <p className="text-sm opacity-80">
            {d.vehicleLabel}
            {d.seats ? ` · ${d.seats} places` : ""}
          </p>
        )}
      </header>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
        <img src={photo} alt={`Véhicule de ${d.company}${d.vehicleLabel ? ` : ${d.vehicleLabel}` : ""}`} className="aspect-[16/9] w-full rounded-2xl object-cover" />
      )}
      {partner && (
        <p className="rounded-2xl bg-brand-soft px-4 py-3 text-sm">
          Recommandé par <strong>{partner}</strong>
        </p>
      )}
      {accountBooking && <p className="rounded-2xl bg-brand-soft p-4 text-sm font-semibold text-brand">Vous réservez depuis votre compte rattaché. Votre demande sera ajoutée à votre fiche existante chez ce chauffeur.</p>}
      {historyBooking&&<p className="rounded-2xl bg-brand-soft p-4 text-sm font-semibold text-brand">Cette demande sera conservée dans votre historique privé, sans rattachement automatique au chauffeur.</p>}
      <RequestForm accountBooking={accountBooking} historyBooking={historyBooking} pilot={isDriverPilot(process.env)} slug={d.slug} vehicle={d.vehicleLabel} seats={d.seats} options={d.options} partnerCode={partner ? code : null} fromQr={sp.o === "qr"}
        initialContact={initialContact} initialFrom={prefill.from} initialTo={prefill.to} />
      {reviews.summary && (
        <section aria-labelledby="avis" className="flex flex-col gap-3">
          <h2 id="avis" className="font-display text-xl font-bold">
            Avis clients · {String(reviews.summary.average).replace(".", ",")} / 5 ({reviews.summary.count})
          </h2>
          <ul className="flex flex-col gap-2">
            {reviews.reviews.map((r, i) => (
              <li key={i} className="flex flex-col gap-1 rounded-2xl border border-line bg-raised p-4">
                <div className="flex items-center justify-between gap-2">
                  <span aria-label={`${r.rating} sur 5`} className="text-accent">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                  <span className="text-xs text-muted">
                    {new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }).format(r.createdAt)}
                  </span>
                </div>
                {r.comment && <p>{r.comment}</p>}
                <p className="text-sm text-muted">{r.name ?? "Client"}</p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">
            Avis vérifiés : seuls les clients ayant fait une course avec ce chauffeur peuvent donner un avis, une fois, dans les 30 jours. Tous les avis sont
            publiés, du plus récent au plus ancien, sans contrepartie. XCELL peut retirer un avis illicite.
          </p>
        </section>
      )}
    </main>
  );
}
