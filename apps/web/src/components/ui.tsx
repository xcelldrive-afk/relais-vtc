import Link from "next/link";
import type { ReactNode } from "react";
import { Chevron, Icon } from "./icons";

/** Trois niveaux de bouton, une seule action principale par écran. */
const base = "relais-action inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-center font-semibold";
export const btn = {
  primary: `${base} bg-brand text-brand-ink hover:bg-brand/90 disabled:opacity-45`,
  secondary: `${base} border border-line bg-raised text-ink hover:bg-sunken`,
  quiet: "inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand hover:underline",
} as const;

/** Titre de page : le titre, une ligne utile, les actions. */
export function PageHead({ title, lead, actions }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{title}</h1>
        {lead && <p className="mt-1.5 break-words text-muted">{lead}</p>}
      </div>
      {/* Téléphone : les actions se partagent la largeur sur une seule ligne. */}
      {actions && <div className="flex w-full gap-2 *:flex-1 max-sm:*:px-3 max-sm:*:text-[0.9375rem] sm:w-auto sm:*:flex-none">{actions}</div>}
    </header>
  );
}

export function SectionHead({ id, title, href, link }: { id?: string; title: string; href?: string; link?: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <h2 id={id} className="text-xl">{title}</h2>
      {href && link && <Link href={href} className={btn.quiet}>{link}</Link>}
    </div>
  );
}

/** Une surface pour toute la liste, séparée par des filets : pas une carte par ligne. */
export const group = "divide-y divide-hairline overflow-hidden rounded-2xl border border-line bg-raised";

export function Row({ href, children, detail, end, prefetch }: { href: string; children: ReactNode; detail?: ReactNode; end?: ReactNode; prefetch?: false }) {
  return (
    <Link href={href} prefetch={prefetch} className="relais-row relais-action flex min-h-14 min-w-0 items-center gap-3 px-4 py-3 hover:bg-sunken">
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium">{children}</span>
        {detail && <span className="block break-words text-sm text-muted">{detail}</span>}
      </span>
      {end}
      <Chevron />
    </Link>
  );
}

/** Le fil d'un trajet : départ, arrivée, reliés. `dark` sur un panneau sombre. */
export function RouteLine({ from, to, dark = false, large = false }: { from: string; to: string; dark?: boolean; large?: boolean }) {
  const line = dark ? "bg-mint/50" : "bg-brand/35", text = large ? "text-lg leading-snug sm:text-xl" : "";
  return (
    <div className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-4">
      <div aria-hidden="true" className="flex flex-col items-center pt-1.5">
        <span className={`size-3 shrink-0 rounded-full border-2 ${dark ? "border-mint" : "border-brand"}`} />
        <span className={`my-1 w-px grow ${line}`} />
      </div>
      <p className={`min-w-0 break-words pb-5 font-medium ${text}`}><span className="sr-only">Départ : </span>{from}</p>
      <div aria-hidden="true" className="flex flex-col items-center pt-1.5"><span className={`size-3 shrink-0 rounded-full ${dark ? "bg-accent" : "bg-brand"}`} /></div>
      <p className={`min-w-0 break-words font-medium ${text}`}><span className="sr-only">Arrivée : </span>{to}</p>
    </div>
  );
}

export function Notice({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "brand" }) {
  return <p role="status" className={`rounded-2xl p-4 text-sm text-ink ${tone === "accent" ? "bg-accent-soft" : "bg-brand-soft"}`}>{children}</p>;
}

/** Mois précédent, mois affiché, mois suivant. */
export function MonthNav({ id, label, previous, next }: { id?: string; label: string; previous: string; next?: string }) {
  const arrow = "grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-sunken";
  return (
    <nav aria-label="Choisir le mois" className="flex items-center justify-between gap-2 border-y border-line py-1.5">
      <Link href={previous} aria-label="Mois précédent" className={arrow}><Icon name="back" /></Link>
      <h2 id={id} className="text-center text-lg first-letter:uppercase">{label}</h2>
      {next ? <Link href={next} aria-label="Mois suivant" className={arrow}><Icon name="back" className="size-5 rotate-180" /></Link> : <span className="min-w-11" />}
    </nav>
  );
}

/** Retour à l'écran précédent, toujours le même geste au même endroit. */
export function Back({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className={btn.quiet + " -mb-3 -ml-1 w-fit justify-self-start"}><Icon name="back" className="size-4" />{children}</Link>;
}

/** Onglets avec compteur. Ils défilent sur téléphone au lieu de passer à la ligne. */
export function Tabs({ label, items }: { label: string; items: { href: string; name: string; count?: number; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 flex gap-5 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
      {items.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.active ? "page" : undefined}
          className={`-mb-px flex min-h-12 shrink-0 items-center gap-2 border-b-2 font-medium ${t.active ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"}`}>
          {t.name}{t.count !== undefined && <span className="text-sm tabular-nums text-muted">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Recherche : un seul champ, le bouton à l'intérieur. */
export function SearchForm({ id, label, placeholder, defaultValue, hidden, action }: { id: string; label: string; placeholder: string; defaultValue: string; hidden?: Record<string, string>; action?: string }) {
  return (
    <form role="search" action={action} className="relative">
      {Object.entries(hidden ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <label htmlFor={id} className="sr-only">{label}</label>
      <Icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted" />
      <input id={id} name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} maxLength={80}
        className="min-h-12 w-full rounded-xl border border-line bg-raised pl-11 pr-28 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
      <button type="submit" className="absolute right-0.5 top-0.5 min-h-11 rounded-lg px-4 text-sm font-semibold text-brand hover:bg-sunken">Rechercher</button>
    </form>
  );
}
