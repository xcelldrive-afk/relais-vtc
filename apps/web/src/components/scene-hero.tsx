import Link from "next/link";
import { Film, type FilmSource } from "./film";
import { Chevron, Icon, type IconName } from "./icons";

export type HeroLink = { icon: IconName; label: string; detail: string; href: string };

/** Ouverture des pages clients : le film en plein cadre, le titre, puis où aller. Rien ne cache la voiture. */
export function SceneHero({ film, title, lead, card, links, note }: { film: FilmSource; title: string; lead: string; card: string; links: HeroLink[]; note?: string }) {
  return (
    <section aria-labelledby="titre-passager" className="bg-deep text-surface" style={{ backgroundColor: "#04080a" }}>
      <div className="relative isolate flex min-h-[min(37rem,69svh)] flex-col justify-end overflow-hidden md:min-h-[calc(100svh-9.5rem)]">
        <Film source={film} className="absolute inset-x-0 top-0 -z-10 h-[79%] md:h-full" />
        <div aria-hidden="true" className="film-ombre absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-6xl px-5 pb-6 pt-28 md:pb-10">
          <h1 id="titre-passager" className="max-w-[13ch] whitespace-pre-line text-[clamp(2.75rem,6vw,5.25rem)] leading-[.98]">{title}</h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-sand">{lead}</p>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-6 md:pb-8">
        <div className="rounded-2xl bg-raised p-2 text-ink md:flex md:items-stretch">
          <h2 className="px-4 pb-2 pt-4 text-2xl md:grid md:w-44 md:shrink-0 md:content-center md:py-0 md:text-xl">{card}</h2>
          <ul className="divide-y divide-hairline md:flex md:flex-1 md:divide-x md:divide-y-0">
            {links.map((d) => (
              <li key={d.href + d.label} className="md:flex-1">
                <Link href={d.href} className="relais-action flex min-h-18 items-center gap-4 rounded-xl px-4 py-3 hover:bg-brand-soft md:h-full">
                  <Icon name={d.icon} className="size-6 text-brand" />
                  <span className="min-w-0 flex-1"><span className="block font-medium">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-3 text-sm text-mist">{note ? `${note} ` : ""}Film en images de synthèse.</p>
      </div>
    </section>
  );
}
