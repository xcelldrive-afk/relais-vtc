import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { FeedbackLink } from "@/components/feedback-link";
import { WorkspaceNav } from "@/components/workspace-nav";
import { DRIVER_LINKS } from "@/lib/workspace-navigation";
import { isDriverPilot } from "@/lib/pilot-config";
import { PilotDriverNav } from "@/components/pilot-driver-nav";

export default function SpaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-5 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/espace" className="min-h-11 content-center font-display text-lg font-bold text-ink">Espace chauffeur</Link>
          <div className="flex items-center gap-2">
            <Link href="/espace#outils" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand hover:underline">Tous mes outils</Link>
            <Suspense fallback={null}><Bell adminLink /></Suspense>
          </div>
        </div>
        {isDriverPilot(process.env) ? <PilotDriverNav /> : <WorkspaceNav label="Navigation chauffeur" links={DRIVER_LINKS} />}
      </div>
      {children}
      <FeedbackLink />
    </>
  );
}
