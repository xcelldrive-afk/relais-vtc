import type { Metadata } from "next";
import Link from "next/link";
import { btn } from "@/components/ui";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <main className="mx-auto grid w-full max-w-xl gap-4 px-5 py-16">
      <h1 className="font-display text-3xl">Page introuvable</h1>
      <p className="text-muted">Cette page n&apos;existe pas, ou elle n&apos;est plus disponible. Si vous avez suivi un lien reçu par message, vérifiez qu&apos;il est complet.</p>
      <Link href="/" className={btn.primary + " sm:w-fit"}>Aller à l&apos;accueil</Link>
    </main>
  );
}
