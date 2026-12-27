import Link from "next/link";
import { NantesMarketing } from "@/components/nantes-marketing";

export function NantesEmpty({ place }: { place?: string }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:gap-14">
      <section className="relative isolate overflow-hidden rounded-[1.5rem] bg-deep p-7 text-surface sm:p-12">
        <div className="relais-marketing-enter max-w-2xl">
          <p className="mb-4 text-sm font-semibold text-mint">{place ?? "Nantes"} · Relais VTC</p>
          <h1 className="text-[clamp(2.6rem,6vw,4.3rem)] leading-[1.04]">{place ? `Transfert VTC · ${place}` : "Réserver un VTC à Nantes"}</h1>
          <p className="mt-4 text-lg text-mist">Aucun chauffeur affiché pour le moment. Aucune demande n’a été envoyée.</p>
          <Link href="/chauffeurs" className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-mint px-5 font-semibold text-deep">Voir les autres villes</Link>
        </div>
      </section>
      {!place && <NantesMarketing availability={false}/>}
    </main>
  );
}
