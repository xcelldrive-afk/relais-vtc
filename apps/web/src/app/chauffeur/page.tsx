import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Chevron } from "@/components/icons";
import { FaqList } from "@/components/local-page";
import { SplitBar } from "@/components/split-bar";
import { StepLine } from "@/components/step-line";
import { btn } from "@/components/ui";
import { DRIVER_APP_PATH } from "@/lib/driver-app";
import { DRIVER_FAQ, DRIVER_PILLARS, DRIVER_STEPS, EXAMPLE } from "@/lib/driver-home-content";
import { seeded } from "@/lib/fibres";
import { hasFullApp } from "@/lib/pilot-config";
import { accountsOpen, isPrivateStage, OPEN_NOTICE } from "@/lib/private-access";
import { faqSchema, graph, organization, publicOrigin, publicPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";

export const metadata: Metadata = publicPage({ title: "Chauffeur VTC : gérer et partager tes courses", path: DRIVER_HOME, driver: true,
  description: "L’appli des chauffeurs VTC indépendants : ta page de réservation, ton agenda, tes factures, et le partage de courses entre collègues avec commission." });

const rnd = seeded(11);
/** Un faisceau autour du trajet : serré chez l'un et chez l'autre, ouvert pendant le passage. */
const FIBRES = Array.from({ length: 18 }, () => { const a = Math.round((rnd() - .5) * 80), b = Math.round((rnd() - .5) * 80), c = Math.round((rnd() - .5) * 44); return { d: `M60 70C190 ${70 + a} 240 ${90 + c} 300 ${150 + c}C360 ${210 + c} 410 ${230 + b} 540 230`, o: Math.round((.2 + rnd() * .4) * 100) / 100 }; });

/** Le relais : la même course passe d'un chauffeur à l'autre. */
function Relay() {
  return (
    <svg role="img" aria-label="Ta course passe à un collègue" viewBox="0 0 600 300" fill="none" className="w-full overflow-visible">
      <path d="M20 70H1600M20 230H1600" stroke="#1d5a53" strokeWidth="44" strokeLinecap="round" />
      {FIBRES.map((f) => <path key={f.d} className="relais-route-draw" pathLength="1" d={f.d} stroke="#c0ebd2" strokeOpacity={f.o} strokeWidth="1.2" strokeLinecap="round" />)}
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
      <section className="overflow-hidden bg-deep text-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-14 pt-12 sm:pt-16 lg:min-h-[min(44rem,calc(100svh-4.5rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:py-14">
          <div>
            <h1 className="max-w-[14ch] text-[clamp(2.75rem,5.4vw,4.75rem)] leading-none">Garde la main sur tes courses.</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-mist">Gère tes demandes, ton agenda et tes factures. Si tu ne peux pas rouler, propose la course à un collègue.</p>
            <div className="mt-7 flex flex-wrap gap-2">
              {full && <Link href="/inscription" className="relais-action inline-flex min-h-13 items-center rounded-xl bg-mint px-5 font-semibold text-ink hover:bg-sand">Créer mon espace</Link>}
              <Link href="/connexion" className="relais-action inline-flex min-h-13 items-center rounded-xl border border-white/35 px-5 font-semibold hover:bg-white/10">Me connecter</Link>
            </div>
            <p className="mt-4"><Link href={DRIVER_APP_PATH} className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-current">Télécharger l’appli Android<Chevron /></Link></p>
            {invited && <p className="mt-4 max-w-md text-sm text-mist">{accountsOpen(process.env) ? OPEN_NOTICE : "Essai privé : la création de compte se fait sur invitation."}</p>}
          </div>
          <Relay />
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-16 px-5 pt-14 sm:gap-24 sm:pt-20">
        <section aria-labelledby="outils" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12">
          <h2 id="outils" className="text-3xl leading-tight sm:text-4xl">Tout ton métier au même endroit</h2>
          <dl className="divide-y divide-line border-y border-line">
            {DRIVER_PILLARS.map(([title, text]) => (
              <div key={title} className="grid gap-1.5 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-6"><dt className="font-display text-lg font-medium leading-snug">{title}</dt><dd className="text-muted">{text}</dd></div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="comment">
          <h2 id="comment" className="text-3xl sm:text-4xl">Une course, deux chauffeurs</h2>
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
