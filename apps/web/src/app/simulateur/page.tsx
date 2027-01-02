import type { Metadata } from "next";
import { Simulator } from "./simulator";

export const metadata: Metadata = { title: "Simulateur de prix" };

export default function Page() {
  return (
    <main className="mx-auto max-w-6xl px-5">
      <p className="mb-2 text-sm font-semibold text-brand">Outil chauffeur · ne réserve pas de course</p>
      <h1 className="text-3xl font-bold md:text-4xl">Simulateur de prix</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Saisis le trajet et tes propres tarifs : le simulateur calcule le prix de la course, options comprises. Rien
        n&apos;est enregistré.
      </p>
      <Simulator />
    </main>
  );
}
