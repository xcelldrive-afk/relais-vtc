import Link from "next/link";

/** Barre des pages d'administration : retour à l'espace du compte et aux notifications. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav aria-label="Administration" className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 px-5 pt-2">
        <Link href="/espace" className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-raised px-4 font-semibold text-brand hover:bg-sunken">
          <span aria-hidden="true">←</span> Retour à mon espace
        </Link>
        <Link href="/espace/notifications" className="flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-sunken">
          Notifications
        </Link>
      </nav>
      {children}
    </>
  );
}
