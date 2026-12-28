import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Film } from "@/components/film";
import { Chevron } from "@/components/icons";
import { FaqList } from "@/components/local-page";
import { SplitBar } from "@/components/split-bar";
import { StepLine } from "@/components/step-line";
import { btn } from "@/components/ui";
import { FILM_CHAUFFEUR } from "@/film/plans";
import { DRIVER_FAQ, DRIVER_PILLARS, DRIVER_STEPS, EXAMPLE } from "@/lib/driver-home-content";
import { hasFullApp } from "@/lib/pilot-config";
import { isPrivateStage } from "@/lib/private-access";
import { faqSchema, graph, organization, publicOrigin, publicPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";

export const metadata: Metadata = publicPage({ title: "Chauffeur VTC : gérer et partager tes courses", path: DRIVER_HOME, driver: true,
  description: "L’appli des chauffeurs VTC indépendants : ta page de réservation, ton agenda, tes factures, et le partage de courses entre collègues avec commission." });

/** Le relais : la même course passe d'un chauffeur à l'autre. */
function Relay() {
  return (
    <svg role="img" aria-label="Ta course passe à un collègue" viewBox="0 0 600 300" fill="none" className="w-full">
      <path d="M20 70H580M20 230H580" stroke="#1d5a53" strokeWidth="44" strokeLinecap="round" />
      <path className="relais-route-draw" pathLength="1" d="M60 70H190C300 70 300 230 410 230H540" stroke="#c0ebd2" strokeWidth="5" strokeLinecap="round" />
      <circle cx="60" cy="70" r="15" fill="#c0ebd2" /><circle cx="540" cy="230" r="15" fill="#e08a1e" />
      <g className="relais-temoin"><rect x="-23" y="-15" width="46" height="30" rx="8" fill="#f3efe0" /><path d="M-12-4H4M-12 5h24" stroke="#123e3c" strokeWidth="3" strokeLinecap="round" /></g>
      <text x="60" y="30" fill="#d0e8df" fontSize="21" textAnchor="middle">Toi</text><text x="580" y="282" fill="#d0e8df" fontSize="21" textAnchor="end">Ton collègue</text>
    </svg>
  );
}

export default function DriverHome() {
  const full = hasFullApp(process.env), invited = isPrivateStage(process.env), origin = publicOrigin();
  const rows = [["Ton collègue qui roule", EXAMPLE.driverCents, "bg-brand"], ["Toi, qui partages (15 %)", EXAMPLE.sharerCents, "bg-accent"], ["Frais de carte et de plateforme", EXAMPLE.stripeCents + EXAMPLE.platformCents, "bg-muted"]] as const;
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph(organization(origin), faqSchema(DRIVER_FAQ)) }} />
      <section className="relative isolate flex min-h-[78svh] flex-col justify-end overflow-hidden bg-deep text-surface [background-color:#04080a] md:min-h-[calc(100svh-4rem)]">
        <Film source={FILM_CHAUFFEUR} className="absolute inset-x-0 top-0 -z-10 h-[62%] md:h-full" />
        <div aria-hidden="true" className="film-ombre film-ombre-haute absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-32 md:pb-16">
            <div className="driver-cinematic-copy"><p className="mb-4 flex items-center gap-2 text-sm font-medium tracking-wide text-mist"><span aria-hidden="true" className="size-2 rounded-full bg-mint" /> Le réseau des chauffeurs indépendants</p>
            <h1 className="max-w-[14ch] text-[clamp(2.75rem,6vw,5.25rem)] leading-[.98]">Garde la main sur tes courses.</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-mist">Gère tes demandes, ton agenda et tes factures. Si tu ne peux pas rouler, propose la course à un collègue.</p>
            <div className="mt-7 flex flex-wrap gap-2">
              {full && <Link href="/inscription" className="relais-action inline-flex min-h-13 items-center rounded-xl bg-mint px-5 font-semibold text-ink hover:bg-sand">Créer mon espace</Link>}
              <Link href="/connexion" className="relais-action inline-flex min-h-13 items-center rounded-xl border border-white/35 px-5 font-semibold hover:bg-white/10">Me connecter</Link>
            </div>
            {invited && <p className="mt-4 max-w-md text-sm text-mist">Essai privé : la création de compte se fait sur invitation.</p>}
            <p className="mt-4 text-sm text-mist">Film en images de synthèse.</p></div>
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-16 px-5 pt-14 sm:gap-24 sm:pt-20">
        <section aria-labelledby="outils" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12">
          <h2 id="outils" className="text-3xl leading-tight sm:text-4xl">Tout ton métier au même endroit</h2>
          <dl className="grid gap-3">
            {DRIVER_PILLARS.map(([title, text]) => (
              <div key={title} className="cinematic-driver-pillar grid gap-2 rounded-2xl border border-line bg-raised p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-6"><dt className="font-display text-lg font-medium leading-snug">{title}</dt><dd className="text-muted">{text}</dd></div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="comment">
          <h2 id="comment" className="text-3xl sm:text-4xl">Une course, deux chauffeurs</h2>
          <div className="mt-8 rounded-3xl bg-deep p-6 text-surface sm:px-12"><div className="mx-auto max-w-3xl"><Relay /></div></div>
          <div className="mt-10"><StepLine steps={DRIVER_STEPS} /></div>
        </section>
        <section aria-labelledby="exemple" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12">
          <div>
            <h2 id="exemple" className="text-3xl leading-tight sm:text-4xl">Exemple : une course à {formatEuros(EXAMPLE.totalCents)}</h2>
            <p className="mt-3 max-w-md text-muted">Tu la partages avec 15 % de commission. Voici la répartition prévue si le client paie par carte. Le paiement en ligne n’est pas encore ouvert.</p>
            <Link href="/simulateur" className={btn.quiet + " mt-3"}>Essayer avec tes tarifs<Chevron /></Link>
          </div>
          <div className="grid content-start gap-4">
            <SplitBar driver={EXAMPLE.driverCents} sharer={EXAMPLE.sharerCents} fees={EXAMPLE.stripeCents + EXAMPLE.platformCents} />
            <dl className="divide-y divide-hairline">
              {rows.map(([label, cents, color]) => (
                <div key={label} className="flex items-center gap-3 py-3"><span aria-hidden="true" className={`size-3 rounded-full ${color}`} /><dt className="flex-1">{label}</dt><dd className="font-display text-xl font-medium tabular-nums">{formatEuros(cents)}</dd></div>
              ))}
            </dl>
          </div>
        </section>
        <FaqList faq={DRIVER_FAQ} />
      </div>
    </main>
  );
}
