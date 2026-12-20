import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "@/components/bell";

/** Barre des pages d'administration : retour à l'espace du compte et notifications en direct. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav aria-label="Administration" className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 pt-2">
        <Link href="/espace" className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-raised px-4 font-semibold text-brand hover:bg-sunken">
          <span aria-hidden="true">←</span> Retour à mon espace
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/admin" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold hover:bg-sunken">Vue d&apos;ensemble</Link>
          <Link href="/admin/chauffeurs" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold hover:bg-sunken">Chauffeurs</Link>
          <Link href="/admin/avis" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold hover:bg-sunken">Avis</Link>
          <Link href="/admin/assistance" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold hover:bg-sunken">Assistance</Link>
          <Link href="/admin/retours" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold hover:bg-sunken">Retours</Link>
          <Suspense fallback={null}>
            <Bell />
          </Suspense>
        </div>
      </nav>
      {children}
    </>
  );
}
