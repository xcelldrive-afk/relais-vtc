import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { RelaisMark } from "@/components/relais-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { WorkspaceNav } from "@/components/workspace-nav";
import { ADMIN_LINKS } from "@/lib/workspace-navigation";
import { PilotWorkspaceTools } from "@/components/pilot-workspace-tools";
import { ADMIN_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";
import { isDriverPilot } from "@/lib/pilot-config";

/** Les pages et actions contrôlent elles-mêmes l’accès admin côté serveur. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pilot = isDriverPilot(process.env);
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-5 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex min-h-11 items-center gap-2 font-display text-lg font-bold text-ink"><RelaisMark /> Administration</p>
          <div className={`flex items-center gap-1 ${pilot ? "min-w-0 flex-wrap" : ""}`}>
            <Link href="/espace" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand hover:underline">Espace chauffeur</Link>
            <ThemeToggle />
            <Suspense fallback={null}><Bell wrap={pilot} /></Suspense>
          </div>
        </div>
        <WorkspaceNav label="Administration" links={ADMIN_LINKS} />
        {pilot && <PilotWorkspaceTools groups={ADMIN_TOOL_GROUPS} label="Outils administration" />}
      </div>
      {children}
    </>
  );
}
