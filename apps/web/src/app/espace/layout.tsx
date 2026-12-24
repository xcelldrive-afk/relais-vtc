import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { HiddenOnFullScreen } from "@/components/full-screen-hidden";
import { RelaisMark } from "@/components/relais-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { FeedbackLink } from "@/components/feedback-link";
import { WorkspaceNav } from "@/components/workspace-nav";
import { DRIVER_LINKS } from "@/lib/workspace-navigation";
import { isDriverPilot } from "@/lib/pilot-config";
import { PilotDriverNav } from "@/components/pilot-driver-nav";
import { PilotWorkspaceTools } from "@/components/pilot-workspace-tools";
import { DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";

export default function SpaceLayout({ children }: { children: React.ReactNode }) {
  const pilot = isDriverPilot(process.env);
  return (
    <>
      <HiddenOnFullScreen>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-4 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/espace" aria-label="Relais VTC, accueil de mon espace" className="flex min-h-11 items-center gap-2 font-display text-lg font-bold text-ink"><RelaisMark /><span className="max-[430px]:sr-only">Relais VTC</span></Link>
          <div className={`flex items-center gap-2 ${pilot ? "min-w-0 flex-wrap" : ""}`}>
            {!pilot && <Link href="/espace#outils" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand hover:underline">Tous mes outils</Link>}
            <ThemeToggle />
            <Suspense fallback={null}><Bell adminLink wrap={pilot} /></Suspense>
          </div>
        </div>
        {pilot ? <>
          <PilotDriverNav />
          <PilotWorkspaceTools groups={DRIVER_TOOL_GROUPS} label="Outils chauffeur" />
        </> : <WorkspaceNav label="Navigation chauffeur" links={DRIVER_LINKS} />}
      </div>
      </HiddenOnFullScreen>
      {children}
      <HiddenOnFullScreen><FeedbackLink /></HiddenOnFullScreen>
    </>
  );
}
