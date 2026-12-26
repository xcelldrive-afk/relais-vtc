import type { Metadata } from "next";
import { connection } from "next/server";
import { Back, btn, PageHead } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { getShowcase } from "@/lib/drivers/showcase";
import { ShowcaseForm } from "./showcase-form";

export const metadata: Metadata = { title: "Ma fiche publique", robots: { index: false, follow: false } };

export default async function ShowcasePage() {
  await connection();
  const id = await driverIdOrRedirect();
  const [facts, profile] = await Promise.all([getShowcase(id), getProfile(id)]);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <PageHead title="Ma fiche publique" lead="Les clients lisent ces informations avant de réserver. Coche seulement ce qui est vrai à chaque course."
        actions={profile && <a href={`/${profile.slug}`} target="_blank" rel="noopener noreferrer" className={btn.secondary}>Voir ma page</a>} />
      <ShowcaseForm facts={facts} />
    </main>
  );
}
