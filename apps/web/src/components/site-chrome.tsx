"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PUBLISHER } from "@/lib/legal";
import { isFullScreen } from "@/lib/full-screen";
import { RelaisMark } from "./relais-mark";
import { ThemeToggle } from "./theme-toggle";

/** L'espace chauffeur et l'administration ont leur propre en-tête : pas de menu public au-dessus. */
const workspace = (path: string) => /^\/(espace|admin)(\/|$)/.test(path);
const link = "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 hover:bg-sunken sm:px-3";

export function SiteHeader({pilot=false}:{pilot?:boolean}={}) {
  const path = usePathname() ?? "";
  if (workspace(path)) return null;
  const passenger = path === "/passager" || path.startsWith("/passager/");
  const pro = path === "/professionnels" || path === "/inscription" || path === "/simulateur";
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 py-3 print:hidden sm:flex-nowrap">
      <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 font-display text-lg font-medium">
        <RelaisMark /> <span className="max-[430px]:sr-only">Relais VTC</span>
      </Link>
      <nav aria-label={pro ? "Navigation professionnelle" : "Navigation passager"} className="flex min-w-0 flex-wrap items-center justify-end text-xs font-medium sm:text-sm">
        {pro ? <><Link href="/professionnels" className={link}>Chauffeurs</Link><Link href="/connexion" className={link}>Connexion pro</Link></> : <>
          <Link href="/reserver" className={link}>Réserver</Link>
          {pilot&&<Link href="/passager" className={link}>Mon espace client</Link>}
          {!passenger && <Link href="/professionnels" className={link+" text-muted"}>Espace chauffeur</Link>}
        </>}
      </nav>
    </header>
  );
}

const small = "inline-flex min-h-11 items-center hover:text-ink";
export function SiteFooter({ pilot = false }: { pilot?: boolean } = {}) {
  const path = usePathname() ?? "";
  if (isFullScreen(path)) return null;
  const compact = workspace(path);
  const passenger = path === "/passager" || path.startsWith("/passager/");
  return (
    <footer className={`mx-auto max-w-6xl border-t border-hairline px-5 text-sm text-muted print:hidden ${compact || passenger ? "mt-6 pb-28 pt-3 sm:pb-6" : "mt-10 py-8"}`}>
      {!compact && <p>Relais VTC est édité par {PUBLISHER.name}, Nantes.</p>}
      <nav aria-label="Informations légales" className="mt-2 flex flex-wrap items-center gap-x-4">
        {!compact && <Link href="/chauffeurs" className={small}>Trouver un chauffeur VTC</Link>}
        {!compact && !passenger && <Link href="/professionnels" className={small}>Espace chauffeur</Link>}
        {!compact && !passenger && pilot && <Link href="/vtc-entreprise" className={small}>Entreprises</Link>}
        <Link href="/mentions-legales" className={small}>Mentions légales</Link>
        <Link href="/cgu" className={small}>Conditions</Link>
        <Link href="/confidentialite" className={small}>Confidentialité</Link>
        {!compact && <ThemeToggle />}
      </nav>
    </footer>
  );
}
