import type { Metadata } from "next";
import Link from "next/link";
import { getDirectory, groupByCity } from "@/lib/directory";
import { publicPage } from "@/lib/seo";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPage({
  title: "Chauffeurs VTC par ville — réservation en ligne",
  description: "Trouvez un chauffeur VTC indépendant vérifié près de chez vous et réservez en ligne sur sa page, au prix de sa grille.",
  path: "/chauffeurs",
});

export default async function DirectoryPage() {
  const cities = groupByCity(await getDirectory());
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Chauffeurs VTC par ville</h1>
      <p className="text-muted">
        Des chauffeurs VTC indépendants, vérifiés par Relais VTC. Choisissez votre ville, puis réservez directement sur la page du chauffeur.
      </p>
      {cities.length === 0 ? (
        <p className="rounded-2xl border border-line bg-raised p-5 text-muted">L&apos;annuaire ouvre bientôt.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {cities.map((c) => (
            <li key={c.slug}>
              <Link href={`/chauffeurs/${c.slug}`} className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-raised px-4 hover:bg-sunken">
                <span className="font-semibold">Chauffeurs VTC à {c.name}</span>
                <span className="text-sm text-muted">{c.drivers.length}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
