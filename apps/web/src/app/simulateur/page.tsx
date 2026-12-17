import type { Metadata } from "next";
import { currentSeoPolicy, publicPageMetadata } from "@/lib/seo-policy";
import { Simulator } from "./simulator";

export const metadata: Metadata = {
  title: "Simulateur de prix pour chauffeurs VTC",
  description: "Estimez le prix d’une course VTC avec votre tarif au kilomètre, vos options et votre minimum de course. Aucune réservation n’est enregistrée.",
  ...publicPageMetadata(currentSeoPolicy(), "/simulateur"),
};

export default function Page() {
  return (
    <main className="mx-auto max-w-6xl px-5">
      <h1 className="text-3xl font-bold md:text-4xl">Simulateur de prix</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Saisis le trajet et tes propres tarifs : le simulateur calcule le prix de la course, options comprises. Rien
        n&apos;est enregistré.
      </p>
      <Simulator />
    </main>
  );
}
