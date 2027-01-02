import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Back, Notice } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getTerritories } from "@/lib/drivers/territories";
import { TerritoriesForm } from "./territories-form";

export const metadata: Metadata = { title: "Mes villes dans l'annuaire", robots: { index: false, follow: false } };

export default async function DirectoryTerritoriesPage() {
  await connection();
  const t = await getTerritories(await driverIdOrRedirect());
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes villes dans l&apos;annuaire</h1>
      <p className="text-muted">Les clients te trouvent sur la page de ton département et de chaque ville choisie, puis réservent directement auprès de toi. Aucune position n&apos;est suivie.</p>
      {t && !t.listed && <Notice>Tu n&apos;apparais pas dans l&apos;annuaire public. Coche la case dans <Link href="/espace/profil" className="font-semibold underline">Mon profil</Link> pour y être visible.</Notice>}
      {t ? <TerritoriesForm department={t.department} cities={t.cities} home={t.city} /> : <Notice>Ce réglage n&apos;est pas encore ouvert.</Notice>}
    </main>
  );
}
