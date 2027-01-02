import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { HiddenOnFullScreen } from "@/components/full-screen-hidden";
import { RelaisMark } from "@/components/relais-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { FeedbackLink } from "@/components/feedback-link";
import { WorkspaceNav } from "@/components/workspace-nav";
import { WorkspaceShell } from "@/components/workspace-shell";
import { DRIVER_LINKS } from "@/lib/workspace-navigation";
import { hasFullApp } from "@/lib/pilot-config";
import { DRIVER_MAIN, DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";

export default function SpaceLayout({ children }: { children: React.ReactNode }) {
  if (hasFullApp(process.env)) return (
    <WorkspaceShell home="/espace" name="Relais VTC" main={DRIVER_MAIN} groups={DRIVER_TOOL_GROUPS} label="Navigation chauffeur" menuHref="/espace/menu"
      actions={<><Link href="/espace/profil/courses-xcell" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-brand hover:underline">GPS</Link><ThemeToggle /><Suspense fallback={null}><Bell adminLink wrap /></Suspense></>}>
      {children}
    </WorkspaceShell>
  );
  return (
    <>
      <HiddenOnFullScreen>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-4 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/espace" aria-label="Relais VTC, accueil de mon espace" className="flex min-h-11 items-center gap-2 font-display text-lg font-bold text-ink"><RelaisMark /><span className="max-[430px]:sr-only">Relais VTC</span></Link>
          <div className="flex items-center gap-2">
            <Link href="/espace#outils" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand hover:underline">Tous mes outils</Link>
            <Link href="/espace/profil/courses-xcell" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-brand hover:underline">GPS</Link>
            <ThemeToggle />
            <Suspense fallback={null}><Bell adminLink /></Suspense>
          </div>
        </div>
        <WorkspaceNav label="Navigation chauffeur" links={DRIVER_LINKS} />
      </div>
      </HiddenOnFullScreen>
      {children}
      <HiddenOnFullScreen><FeedbackLink /></HiddenOnFullScreen>
    </>
  );
}
