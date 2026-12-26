import type { Metadata } from "next";
import { connection } from "next/server";
import { Back, btn, Notice, PageHead } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { getIntro, INTRO_MAX, INTRO_MIN } from "@/lib/drivers/intro";
import { getShowcase } from "@/lib/drivers/showcase";
import { IntroForm } from "./intro-form";
import { ShowcaseForm } from "./showcase-form";

export const metadata: Metadata = { title: "Ma fiche publique", robots: { index: false, follow: false } };

export default async function ShowcasePage() {
  await connection();
  const id = await driverIdOrRedirect();
  const [facts, profile, intro] = await Promise.all([getShowcase(id), getProfile(id), getIntro(id)]);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <PageHead title="Ma fiche publique" lead="Les clients lisent ces informations avant de réserver. Coche seulement ce qui est vrai à chaque course."
        actions={profile && <a href={`/${profile.slug}`} target="_blank" rel="noopener noreferrer" className={btn.secondary}>Voir ma page</a>} />
      <ShowcaseForm facts={facts} />
      <section aria-labelledby="presentation" className="grid gap-4 border-t border-line pt-8">
        <div><h2 id="presentation" className="text-xl">Ma présentation</h2><p className="mt-1 text-sm text-muted">Quelques lignes avec tes mots. Relais VTC les relit avant de les publier.</p></div>
        {intro.reason ? <Notice><strong>À corriger :</strong> {intro.reason}{intro.published && " Ton texte précédent reste en ligne."}</Notice>
          : intro.draft ? <Notice tone="brand">En cours de relecture.{intro.published && " Ton texte précédent reste en ligne."}</Notice>
          : intro.published && <Notice tone="brand">En ligne sur ta page.</Notice>}
        <IntroForm text={intro.draft ?? intro.published ?? ""} min={INTRO_MIN} max={INTRO_MAX} />
      </section>
    </main>
  );
}
