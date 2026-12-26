import type { Metadata } from "next";
import { connection } from "next/server";
import { ReadyBar, ReadySteps } from "@/components/ready";
import { Back, btn, PageHead } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { readiness } from "@/lib/drivers/ready";
import { getReadySteps } from "@/lib/drivers/ready-steps";
import { storageConfigured } from "@/lib/storage";

export const metadata: Metadata = { title: "Recevoir des réservations", robots: { index: false, follow: false } };

export default async function ReadyPage() {
  await connection();
  const id = await driverIdOrRedirect();
  const [done, profile] = await Promise.all([getReadySteps(id), getProfile(id)]);
  const ready = readiness(done, { photo: storageConfigured() }), online = done.includes("verified") && done.includes("tariff");
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-7 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <PageHead title="Recevoir des réservations" lead={ready.done === ready.total ? "Ta fiche est complète." : ready.open ? "Tu peux recevoir des demandes. Voici de quoi être choisi plus souvent." : "Ce qui est fait, et ce qu’il reste à faire."}
        actions={online && profile && <a href={`/${profile.slug}`} target="_blank" rel="noopener noreferrer" className={btn.secondary}>Voir ma page</a>} />
      <ReadyBar ready={ready} />
      <section aria-labelledby="necessaire" className="grid gap-3"><h2 id="necessaire" className="text-xl">Le nécessaire</h2><ReadySteps steps={ready.steps.filter((s) => s.needed)} /></section>
      <section aria-labelledby="plus" className="grid gap-3"><h2 id="plus" className="text-xl">Pour être choisi</h2><ReadySteps steps={ready.steps.filter((s) => !s.needed)} /></section>
    </main>
  );
}
