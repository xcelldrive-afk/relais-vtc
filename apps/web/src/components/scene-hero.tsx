import Link from "next/link";
import type { ReactNode } from "react";
import { Chevron, IconBadge, type IconName } from "./icons";
import {JourneyRibbon,type JourneyScene} from "./journey-ribbon";

export type HeroLink = { icon: IconName; label: string; detail: string; href: string };

/** Ouverture des pages clients : une phrase, une action. Rien d'autre. */
export function SceneHero({ title, lead, compact = false, journey, children }: { /** Sous un fil d'Ariane : moins de vide au-dessus. */ compact?: boolean; title: ReactNode; lead: ReactNode; journey?:JourneyScene; children?: ReactNode }) {
  if(journey) return <section aria-labelledby="titre-page" className="mx-auto grid w-full max-w-6xl min-w-0 gap-6 px-5 pb-12 pt-6 sm:gap-8 sm:pb-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:pt-12">
    <div className="grid min-w-0 gap-3 text-left sm:gap-4">
      <h1 id="titre-page" className="max-w-[19ch] break-words text-[clamp(2.4rem,5.2vw,4.4rem)] leading-[1.03]">{title}</h1>
      <p className="max-w-xl text-lg leading-relaxed text-muted sm:text-xl">{lead}</p>
    </div>
    {children && <div className="order-2 grid w-full min-w-0 justify-items-center gap-4 text-center lg:order-3 lg:col-span-2">{children}</div>}
    <div className="order-3 min-w-0 lg:order-2"><JourneyRibbon {...journey}/></div>
  </section>;
  return (
    <section aria-labelledby="titre-page">
      <div className={`mx-auto grid max-w-4xl justify-items-center gap-6 px-5 pb-14 text-center sm:gap-7 sm:pb-20 ${compact ? "pt-8 sm:pt-14" : "pt-14 sm:pt-24"}`}>
        <h1 id="titre-page" className="epure-titre">{title}</h1>
        <p className="max-w-xl text-balance text-lg leading-relaxed text-muted sm:text-xl">{lead}</p>
        {children}
      </div>
    </section>
  );
}

/** Trois départs au plus, sur une seule surface. */
export function HeroLinks({ label, links }: { label: string; links: HeroLink[] }) {
  return (
    <nav aria-label={label} className="mt-2 grid w-full max-w-4xl gap-2 text-left sm:flex">
      {links.map((d) => (
        <Link key={d.href + d.label} href={d.href} className="relais-visual-link epure-ligne flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-line bg-raised px-3 py-3 hover:border-brand/40 sm:px-4">
          <IconBadge name={d.icon} />
          <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span>
          <Chevron />
        </Link>
      ))}
    </nav>
  );
}

/** Une section : un grand titre, une phrase, de l'air. */
export function Section({ id, title, lead, tone = "clair", split = false, wide = false, children }: { /** Même largeur que l'accueil. */ wide?: boolean; id: string; title: ReactNode; lead?: string; tone?: "clair" | "gris"; /** Sur grand écran : le titre reste à gauche pendant que le contenu défile à droite. */ split?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`scroll-mt-20 py-20 sm:py-32 ${tone === "gris" ? "bg-sunken" : ""}`}>
      <div className={`mx-auto px-5 ${split ? "max-w-[84rem] sm:px-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16" : wide ? "max-w-[84rem] sm:px-10" : "max-w-6xl"}`}>
        <div className={split ? "self-start lg:sticky lg:top-28" : ""}>
          <h2 id={id} className={`scroll-mt-24 text-balance leading-[1.03] ${split ? "max-w-[14ch] text-[clamp(2.25rem,5vw,4rem)]" : wide ? "max-w-[22ch] text-[clamp(2.25rem,5vw,4rem)]" : "max-w-[22ch] text-[clamp(2rem,4.6vw,3.5rem)]"}`}>{title}</h2>
          {lead && <p className={`mt-4 text-lg leading-relaxed text-muted ${split ? "max-w-md" : "max-w-xl"}`}>{lead}</p>}
        </div>
        <div className={split ? "mt-10 min-w-0 sm:mt-12 lg:mt-1" : "mt-10 sm:mt-14"}>{children}</div>
      </div>
    </section>
  );
}
