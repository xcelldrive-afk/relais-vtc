import { Breadcrumbs } from "@/components/breadcrumbs";
import { hasSurcharge, surchargeSummary } from "@relais/shared";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { cache } from "react";
import { hubPrefill } from "@/lib/hub-prefill";
import { breadcrumbs, graph, publicOrigin, publicPage } from "@/lib/seo";
import { fitTitle } from "@/lib/seo-paths";
import { RelatedLinks } from "@/components/local-page";
import { publicIntro } from "@/lib/drivers/intro";
import { publicFacts } from "@/lib/drivers/showcase";
import { languageCodes, showcaseSections, spokenLine } from "@/lib/drivers/showcase-kinds";
import { citySlug, getCity } from "@/lib/directory";
import { photoUrl } from "@/lib/vehicles/photos";
import { normalizePartnerCode } from "@/lib/partners";
import { getPublicDriver, getPublicPartner, getSlugRedirect } from "@/lib/public-booking";
import { getPublicReviews } from "@/lib/reviews";
import { hasFullApp,isAccountBookingEnabled } from "@/lib/pilot-config";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import {bookingContactPrefill,type BookingContactPrefill} from "@/lib/booking-contact";
import { passengerClientLink } from "@/lib/client-links";
import { readSavedPlaces } from "@/lib/saved-places-reader";
import { RequestForm } from "./request-form";

export const dynamic = "force-dynamic";

const load = cache((slug: string) => getPublicDriver(slug));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return { title: "Chauffeur introuvable", robots: { index: false } };
  const where = d.city ? ` à ${d.city}` : "";
  return publicPage({
    exact: true, title: fitTitle(`${d.company} : chauffeur VTC${where}, réservation en ligne`, `${d.company} : chauffeur VTC${where}`, d.company),
    description: `Réservez votre course avec ${d.company}, chauffeur VTC${where}. Prix du trajet affiché avant l'envoi de votre demande. Confirmation par le chauffeur.`,
    path: `/${d.slug}`,
  });
}

export default async function DriverPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ p?: string | string[]; o?: string | string[]; vers?: string | string[]; depuis?: string | string[]; compte?: string | string[] }> }) {
  const { slug } = await params;
  const d = await load(slug);
  const sp = await searchParams;
  let accountBooking = hasFullApp(process.env) && sp.compte === "1";
  let historyBooking=false;
  let initialContact:BookingContactPrefill|undefined;
  if(isAccountBookingEnabled(process.env)&&!accountBooking){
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
  const [saved, photo, reviews, found, intro, city] = await Promise.all([accountBooking || historyBooking ? readSavedPlaces() : null, photoUrl(d.photoKey).catch(() => null), getPublicReviews(d.slug), publicFacts(d.slug), publicIntro(d.slug), d.city ? getCity(citySlug(d.city)).catch(() => null) : null]);
  const facts = found.get(d.slug) ?? [], sections = showcaseSections(facts), spoken = spokenLine(facts);
  const paid = sections.find((s) => s.key === "pay"), languages = languageCodes(facts), origin = publicOrigin();
  const crumbs = [{ name: "France", path: "/" }, { name: "Chauffeurs", path: "/chauffeurs" }, ...(city ? [{ name: city.name, path: `/chauffeurs/${city.slug}` }] : []), { name: d.company, path: `/${d.slug}` }];
  const jsonLd = graph(
    breadcrumbs(origin, crumbs),
    {
    "@type": "TaxiService", url: `${origin}/${d.slug}`, ...(intro ? { description: intro } : {}),
    name: d.company,
    provider: { "@type": "LocalBusiness", name: d.company, ...(d.city ? { address: { "@type": "PostalAddress", addressLocality: d.city, addressCountry: "FR" } } : {}),
      ...(languages.length ? { knowsLanguage: languages } : {}), ...(paid ? { paymentAccepted: paid.labels.join(", ") } : {}) },
    ...(d.city ? { areaServed: d.city } : {}),
  });
  return (
    <main>
      <Breadcrumbs items={crumbs} className="max-w-xl px-4" />
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 pb-12 pt-2">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <header className="flex flex-col gap-1 rounded-2xl bg-deep p-5 text-surface">
        <p className="text-xs font-semibold text-brand-soft">Chauffeur VTC{d.city ? ` · ${d.city}` : ""}</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{d.company}</h1>
        {d.vehicleLabel && (
          <p className="text-sm opacity-80">
            {d.vehicleLabel}
            {d.seats ? ` · ${d.seats} places` : ""}
          </p>
        )}
        {spoken && <p className="text-sm opacity-80">{spoken}</p>}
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
      <RequestForm accountBooking={accountBooking} historyBooking={historyBooking} pilot={hasFullApp(process.env)} slug={d.slug} vehicle={d.vehicleLabel} seats={d.seats} options={d.options} partnerCode={partner ? code : null} fromQr={sp.o === "qr"}
        initialContact={initialContact} saved={saved} initialFrom={prefill.from} initialTo={prefill.to} />
      {hasSurcharge(d.tariff.surcharge) && <p className="text-sm text-muted">Tarifs de ce chauffeur : {surchargeSummary(d.tariff.surcharge)}. La majoration est déjà comprise dans le prix affiché avant votre demande.</p>}
      {intro && (
        <section aria-labelledby="presentation" className="grid gap-2">
          <h2 id="presentation" className="font-display text-xl font-bold">À propos</h2>
          <p className="break-words leading-relaxed">{intro}</p>
        </section>
      )}
      {sections.length > 0 && (
        <section aria-labelledby="fiche" className="grid gap-3">
          <h2 id="fiche" className="font-display text-xl font-bold">Bon à savoir</h2>
          <dl className="divide-y divide-hairline border-y border-line">
            {sections.map((s) => <div key={s.key} className="grid gap-1 py-3.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4"><dt className="font-medium">{s.title}</dt><dd className="text-muted">{s.labels.map((l, i) => (i === 0 || l === "Wi-Fi" ? l : l[0]!.toLowerCase() + l.slice(1))).join(", ")}</dd></div>)}
          </dl>
          <p className="text-sm text-muted">Informations données par {d.company}.</p>
        </section>
      )}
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
      {city && <RelatedLinks links={[{ href: `/chauffeurs/${city.slug}`, label: `Tous les chauffeurs VTC à ${city.name}` }]} />}
      </div>
    </main>
  );
}
