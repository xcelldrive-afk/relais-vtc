import Link from "next/link";
import type { ReactNode } from "react";
import { Film, type FilmSource } from "./film";
import { Chevron, Icon, type IconName } from "./icons";

export type HeroLink = { icon: IconName; label: string; detail: string; href: string };

/** Le film dans son cadre : il s'ouvre en grand quand il arrive au milieu de l'écran. */
export function FilmFrame({ film }: { film: FilmSource }) {
  return (
    <div className="mx-auto max-w-[96rem] px-3 sm:px-6">
      <div className="film-cadre relative isolate aspect-[4/5] max-h-[80svh] w-full overflow-hidden rounded-[1.75rem] bg-deep text-surface md:aspect-video md:rounded-[2.25rem]">
        <Film source={film} className="absolute inset-0 -z-10" button="bottom-4 right-4" />
      </div>
      <p className="mt-3 text-center text-xs text-muted">Film en images de synthèse.</p>
    </div>
  );
}

/** Ouverture des pages clients : une phrase, une action, puis l'image. Rien d'autre. */
export function SceneHero({ film, title, lead, compact = false, cinematic = false, children }: { film?: FilmSource; /** Sous un fil d'Ariane : moins de vide au-dessus. */ compact?: boolean; /** Composition éditoriale : film et recherche dans le même écran sur ordinateur. */ cinematic?: boolean; title: ReactNode; lead: ReactNode; children?: ReactNode }) {
  if (film && cinematic) return (
    <section aria-labelledby="titre-page" data-layout="cinematic" className="cinematic-hero mx-auto grid max-w-[88rem] items-center gap-8 px-5 pb-9 pt-9 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-10 lg:pb-12 lg:pt-10 xl:gap-14">
      <link rel="preload" as="image" href={film.posterNarrow} media="(max-width: 767px)" fetchPriority="high" />
      <link rel="preload" as="image" href={film.poster} media="(min-width: 768px)" fetchPriority="high" />
      <div className="cinematic-copy relative z-10 grid min-w-0 content-center gap-5 lg:py-7">
        <p className="cinematic-eyebrow flex items-center gap-2 text-sm font-medium text-brand"><span aria-hidden="true" className="size-2 rounded-full bg-brand" /> Mobilité sur réservation</p>
        <h1 id="titre-page" className="cinematic-title">{title}</h1>
        <p className="max-w-[35rem] text-pretty text-lg leading-relaxed text-muted sm:text-xl">{lead}</p>
        <div className="mt-1 grid min-w-0 gap-4">{children}</div>
      </div>
      <figure className="cinematic-image min-w-0">
        <div className="cinematic-frame relative isolate aspect-[4/3] w-full overflow-hidden sm:aspect-[16/10] rounded-[1.65rem] bg-deep text-sand lg:aspect-[5/4] xl:rounded-[2rem]">
          <Film source={film} className="absolute inset-0 -z-10" button="bottom-4 right-4 sm:bottom-5 sm:right-5" />
          <div aria-hidden="true" className="cinematic-frame-shade pointer-events-none absolute inset-0 -z-10" />
          <div className="pointer-events-none absolute bottom-4 left-4 max-w-[70%] sm:bottom-5 sm:left-5"><p className="text-sm font-medium tracking-wide text-mist">Relais VTC</p><p className="mt-0.5 text-lg font-medium text-white sm:text-xl">Le trajet, en toute simplicité.</p></div>
        </div>
        <figcaption className="mt-2 text-right text-xs text-muted">Film en images de synthèse.</figcaption>
      </figure>
    </section>
  );
  return (
    <section aria-labelledby="titre-page">
      {film && <>
        <link rel="preload" as="image" href={film.posterNarrow} media="(max-width: 767px)" fetchPriority="high" />
        <link rel="preload" as="image" href={film.poster} media="(min-width: 768px)" fetchPriority="high" />
      </>}
      <div className={`mx-auto grid max-w-4xl justify-items-center gap-6 px-5 pb-14 text-center sm:gap-7 sm:pb-20 ${compact ? "pt-8 sm:pt-14" : "pt-14 sm:pt-24"}`}>
        <h1 id="titre-page" className="epure-titre">{title}</h1>
        <p className="max-w-xl text-balance text-lg leading-relaxed text-muted sm:text-xl">{lead}</p>
        {children}
      </div>
      {film && <FilmFrame film={film} />}
    </section>
  );
}

/** Trois départs au plus, sur une seule surface. */
export function HeroLinks({ label, links }: { label: string; links: HeroLink[] }) {
  return (
    <nav aria-label={label} className="cinematic-links mt-2 w-full max-w-3xl rounded-3xl bg-sunken p-2 text-left sm:flex">
      {links.map((d) => (
        <Link key={d.href + d.label} href={d.href} className="epure-ligne flex min-h-16 flex-1 items-center gap-3 rounded-2xl px-4 py-3">
          <Icon name={d.icon} className="size-6 text-brand" />
          <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span>
          <Chevron />
        </Link>
      ))}
    </nav>
  );
}

/** Une section : un grand titre, une phrase, de l'air. */
export function Section({ id, title, lead, tone = "clair", children }: { id: string; title: ReactNode; lead?: string; tone?: "clair" | "gris"; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`scroll-mt-20 py-20 sm:py-32 ${tone === "gris" ? "bg-sunken [--film-fond:var(--surface-sunken)]" : ""}`}>
      <div className="mx-auto max-w-6xl px-5">
        <h2 id={id} className="max-w-[22ch] scroll-mt-24 text-balance text-[clamp(2rem,4.6vw,3.5rem)] leading-[1.05]">{title}</h2>
        {lead && <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">{lead}</p>}
        <div className="mt-10 sm:mt-14">{children}</div>
      </div>
    </section>
  );
}
