import Link from "next/link";
import { Chevron, Icon, type IconName } from "./icons";
import { NantesScene } from "./nantes-scene";

export type HeroLink = { icon: IconName; label: string; detail: string; href: string };

/** Ouverture des pages clients : la ville à l'aube, la réponse d'abord, puis où aller. Pleine largeur. */
export function SceneHero({ title, lead, card, links, note }: { title: string; lead: string; card: string; links: HeroLink[]; note?: string }) {
  return (
    <section aria-labelledby="titre-passager" className="relative isolate overflow-hidden bg-deep text-surface" style={{ backgroundColor: "#0a2827" }}>
      <NantesScene className="absolute inset-x-0 top-0 -z-10 h-[32rem] w-full lg:h-full" />
      <div className="mx-auto grid max-w-6xl px-5 pb-6 pt-8 sm:pt-12 lg:min-h-[min(46rem,calc(100svh-5rem))] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-16 lg:pb-44 lg:pt-16">
        <div className="min-h-[29.5rem] lg:min-h-0">
          <h1 id="titre-passager" className="max-w-[13ch] text-[clamp(2.6rem,6.4vw,5rem)] leading-[1] whitespace-pre-line">{title}</h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-sand">{lead}</p>
        </div>
        <div className="rounded-2xl bg-raised p-2 text-ink">
          <h2 className="px-4 pb-2 pt-4 text-2xl">{card}</h2>
          <ul className="divide-y divide-hairline">
            {links.map((d) => (
              <li key={d.href + d.label}>
                <Link href={d.href} className="relais-action flex min-h-18 items-center gap-4 rounded-xl px-4 py-3 hover:bg-brand-soft">
                  <Icon name={d.icon} className="size-6 text-brand" />
                  <span className="min-w-0 flex-1"><span className="block font-medium">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
          {note && <p className="px-4 pb-4 pt-3 text-sm text-muted">{note}</p>}
        </div>
      </div>
    </section>
  );
}
