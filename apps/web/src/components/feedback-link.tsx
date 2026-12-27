"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Lien « Un problème ? » en bas de l'espace, avec la page en cours. */
export function FeedbackLink() {
  const path = usePathname();
  if (path.startsWith("/espace/retour") || path.includes("/pancarte")) return null;
  return (
    <Link
      href={`/espace/retour?page=${encodeURIComponent(path)}`}
      className="mx-auto mt-6 mb-4 flex min-h-11 w-fit items-center rounded-xl border border-line bg-raised px-4 text-sm font-semibold text-muted hover:text-ink print:hidden"
    >
      Un problème ? Une idée ? Dis-le-nous
    </Link>
  );
}
