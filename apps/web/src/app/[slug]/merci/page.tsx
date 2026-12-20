import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicDriver } from "@/lib/public-booking";

export const metadata: Metadata = { title: "Demande envoyée", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ThanksPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string; suivi?: string }> }) {
  const [{ slug }, { ref, suivi }] = await Promise.all([params, searchParams]);
  const d = await getPublicDriver(slug);
  if (!d) notFound();
  const reference = ref && /^RV-\d{4}-\d{6}$/.test(ref) ? ref : null;
  const tracking = suivi && /^[A-Za-z0-9_-]{24}$/.test(suivi) ? suivi : null;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-10">
      <h1 className="font-display text-3xl font-bold">Demande envoyée</h1>
      <p className="w-fit rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-ink">En attente de confirmation du chauffeur</p>
      <p className="rounded-2xl bg-brand-soft p-4">
        {d.company} a bien reçu votre demande{reference ? <> (référence <strong>{reference}</strong>)</> : null}. Le chauffeur vous contacte pour confirmer la course.
      </p>
      <p className="text-sm text-muted">La course n&apos;est réservée qu&apos;après la confirmation du chauffeur.</p>
      {tracking && (
        <Link href={`/suivi/${tracking}`} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Suivre ma demande
        </Link>
      )}
      <Link href={`/${d.slug}`} className="flex min-h-11 items-center font-semibold text-brand">
        Faire une autre demande
      </Link>
    </main>
  );
}
