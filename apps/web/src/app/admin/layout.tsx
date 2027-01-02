import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { RelaisMark } from "@/components/relais-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { WorkspaceNav } from "@/components/workspace-nav";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ADMIN_LINKS } from "@/lib/workspace-navigation";
import { ADMIN_MAIN, adminToolGroups } from "@/lib/pilot-workspace-tools";
import { hasFullApp, isDriverPilot } from "@/lib/pilot-config";

/** Les pages et actions contrôlent elles-mêmes l’accès admin côté serveur. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const toDriver = <Link href="/espace" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">Espace chauffeur</Link>;
  if (hasFullApp(process.env)) return (
    <WorkspaceShell home="/admin" name="Administration" main={ADMIN_MAIN} groups={adminToolGroups(isDriverPilot(process.env))} label="Navigation administration" menuHref="/admin/menu"
      actions={<><span className="max-sm:hidden">{toDriver}</span><ThemeToggle /><Suspense fallback={null}><Bell wrap /></Suspense></>}>
      {children}
    </WorkspaceShell>
  );
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-5 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex min-h-11 items-center gap-2 font-display text-lg font-bold text-ink"><RelaisMark /> Administration</p>
          <div className="flex items-center gap-1">{toDriver}<ThemeToggle /><Suspense fallback={null}><Bell /></Suspense></div>
        </div>
        <WorkspaceNav label="Administration" links={ADMIN_LINKS} />
      </div>
      {children}
    </>
  );
}
