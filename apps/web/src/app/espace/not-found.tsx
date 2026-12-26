import type { Metadata } from "next";
import Link from "next/link";
import { btn } from "@/components/ui";

export const metadata: Metadata = { title: "Page introuvable" };

/** Même réponse si le dossier n'existe pas ou s'il est à un autre chauffeur : on ne dit pas lequel des deux. */
export default function EspaceNotFound() {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-4 px-4 py-12 sm:px-5">
      <h1 className="font-display text-3xl">Page introuvable</h1>
      <p className="text-muted">Ce dossier n&apos;existe pas, ou tu n&apos;y as pas accès. Une course prise par un collègue ne s&apos;ouvre plus dans ton espace.</p>
      <Link href="/espace/courses" className={btn.primary + " sm:w-fit"}>Voir mes courses</Link>
      <Link href="/espace/propositions" className={btn.quiet + " sm:w-fit"}>Voir les courses proposées</Link>
    </main>
  );
}
