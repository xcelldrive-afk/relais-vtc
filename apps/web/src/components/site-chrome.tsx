"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PUBLISHER } from "@/lib/legal";
import { isFullScreen } from "@/lib/full-screen";
import { DRIVER_HOME, isAuthPath, siteSpace, type SiteSpace } from "@/lib/site-space";
import { RelaisMark } from "./relais-mark";
import { ThemeToggle } from "./theme-toggle";

/** L'espace chauffeur et l'administration ont leur propre en-tête : pas de menu public au-dessus. */
const workspace = (path: string) => /^\/(espace|admin)(\/|$)/.test(path);
const link = "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 sm:px-3";
const bar = "mx-auto flex max-w-6xl items-center justify-between gap-x-3 px-5 py-3";

/** Côté client : fond clair, réserver et retrouver ses trajets. Côté chauffeur : bandeau sombre, ses outils. */
function Bar({ space, full, wide = false }: { space: SiteSpace; full: boolean; /** L’accueil est plus large que les autres pages. */ wide?: boolean }) {
  if (space === "chauffeur") return (
    <header className="bg-deep text-white print:hidden">
      <div className={bar}>
        <Link href={DRIVER_HOME} className="flex min-h-11 shrink-0 items-center gap-2.5 font-display text-lg font-medium">
          <RelaisMark /><span className="max-[374px]:sr-only">Relais VTC <span className="font-normal text-mist max-[430px]:block max-[430px]:text-sm max-[430px]:leading-none">chauffeurs</span></span>
        </Link>
        <nav aria-label="Navigation chauffeur" className="-mr-2 flex items-center text-sm font-medium">
          <Link href="/simulateur" className={`${link} hover:bg-white/10`}>Simulateur</Link>
          <Link href="/connexion" className={`${link} hover:bg-white/10`}>Se connecter</Link>
        </nav>
      </div>
    </header>
  );
  // Côté client : une barre translucide, le contenu passe dessous.
  return (
    <header className="epure-barre sticky top-0 z-30 print:hidden"><div className={`mx-auto flex items-center justify-between gap-x-2 px-3 py-1.5 sm:gap-x-3 ${wide ? "max-w-[84rem] sm:px-10" : "max-w-6xl sm:px-5"}`}>
      <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 font-medium tracking-tight">
        <RelaisMark size={28} /> <span className={space === "client" ? "max-[430px]:sr-only" : ""}>Relais VTC</span>
      </Link>
      {space === "client" && <nav aria-label="Navigation principale" className="flex min-w-0 flex-wrap items-center justify-end text-sm font-medium sm:-mr-2">
        <Link href="/#regions" className={`${link} max-[359px]:hidden hover:bg-ink/5`}>Régions</Link>
        {full && <Link href="/passager" className={`${link} hover:bg-ink/5`}>Mes trajets</Link>}
        <Link href="/reserver" className="relais-action ml-1.5 inline-flex min-h-11 items-center"><span className="rounded-full bg-brand px-4 py-1.5 text-brand-ink">Réserver</span></Link>
      </nav>}
    </div></header>
  );
}

/** Seules les pages de connexion lisent l'adresse complète ; les autres pages restent fixes. */
function AuthBar({ path, full }: { path: string; full: boolean }) {
  return <Bar space={siteSpace(path, useSearchParams().get("espace"))} full={full} />;
}

export function SiteHeader({ pilot = false }: { pilot?: boolean } = {}) {
  const path = usePathname() ?? "";
  if (workspace(path)) return null;
  if (isAuthPath(path)) return <Suspense fallback={<Bar space="neutre" full={pilot} />}><AuthBar path={path} full={pilot} /></Suspense>;
  return <Bar space={siteSpace(path)} full={pilot} wide={path === "/"} />;
}

const small = "inline-flex min-h-11 items-center hover:text-ink";
export function SiteFooter({ pilot = false }: { pilot?: boolean } = {}) {
  const path = usePathname() ?? "";
  if (isFullScreen(path)) return null;
  const compact = workspace(path);
  const passenger = path === "/passager" || path.startsWith("/passager/");
  const space = siteSpace(path), other = !compact && !passenger && !isAuthPath(path);
  return (
    <footer className={`mx-auto border-t border-hairline px-5 text-sm text-muted print:hidden ${path === "/" ? "max-w-[84rem] border-t-0 sm:px-10" : "max-w-6xl"} ${compact ? "mt-6 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3 lg:pb-6" : passenger ? "mt-6 pb-28 pt-3 sm:pb-6" : "mt-10 py-8"}`}>
      {!compact && <p>Relais VTC est édité par {PUBLISHER.name}, Nantes.</p>}
      <nav aria-label="Informations légales" className="mt-2 flex flex-wrap items-center gap-x-4">
        {other && space === "client" && <Link href="/chauffeurs" className={small}>Trouver un chauffeur VTC</Link>}
        {other && space === "client" && <Link href="/guides" className={small}>Guides</Link>}
        {other && space === "client" && <Link href="/trajets" className={small}>Trajets</Link>}
        {other && space === "client" && pilot && <Link href="/vtc-entreprise" className={small}>Entreprises</Link>}
        {other && space === "client" && pilot && <Link href="/partenaires" className={small}>Hôtels et agences</Link>}
        <Link href="/mentions-legales" className={small}>Mentions légales</Link>
        <Link href="/cgu" className={small}>Conditions</Link>
        <Link href="/confidentialite" className={small}>Confidentialité</Link>
        {!compact && <ThemeToggle />}
      </nav>
      {other && <p className="mt-3 border-t border-hairline pt-3">
        {space === "chauffeur"
          ? <Link href="/" className={small + " font-medium"}>Vous cherchez un chauffeur ? Aller au site de réservation</Link>
          : <Link href={DRIVER_HOME} className={small + " font-medium"}>Vous êtes chauffeur VTC ? Aller au site des chauffeurs</Link>}
      </p>}
    </footer>
  );
}
