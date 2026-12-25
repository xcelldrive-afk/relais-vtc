import Link from "next/link";
import type { ReactNode } from "react";
import { Chevron } from "./icons";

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
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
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
    <Link href={href} prefetch={prefetch} className="relais-action flex min-h-14 min-w-0 items-center gap-3 px-4 py-3 hover:bg-sunken">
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
