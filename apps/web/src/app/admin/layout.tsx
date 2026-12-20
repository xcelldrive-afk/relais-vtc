import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";
import { WorkspaceNav } from "@/components/workspace-nav";
import { ADMIN_LINKS } from "@/lib/workspace-navigation";

/** Les pages et actions contrôlent elles-mêmes l’accès admin côté serveur. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-2 px-5 pt-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-lg font-bold text-ink">Administration Relais VTC</p>
          <div className="flex items-center gap-1">
            <Link href="/espace" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brand hover:underline">Espace chauffeur</Link>
            <Suspense fallback={null}><Bell /></Suspense>
          </div>
        </div>
        <WorkspaceNav label="Administration" links={ADMIN_LINKS} />
      </div>
      {children}
    </>
  );
}
