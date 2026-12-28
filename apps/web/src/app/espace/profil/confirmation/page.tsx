import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Back, Notice } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getInstantSetting } from "@/lib/drivers/instant-setting";
import { InstantForm } from "./instant-form";

export const metadata: Metadata = { title: "Confirmation automatique", robots: { index: false, follow: false } };
const inline = "font-semibold underline";

export default async function InstantPage() {
  await connection();
  const s = await getInstantSetting(await driverIdOrRedirect());
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Confirmation automatique</h1>
      <p className="text-muted">Quand tu es libre, la réservation du client est confirmée aussitôt. Tu reçois une alerte, et la course est dans ton agenda.</p>
      {!s ? <Notice>Ce réglage n&apos;est pas encore ouvert.</Notice> : <>
        {!s.hasVehicle && <Notice>Ajoute <Link href="/espace/profil/vehicules" className={inline}>ta voiture</Link> : sans elle, aucune course n&apos;est confirmée automatiquement.</Notice>}
        {s.hasVehicle && !s.hasLuggage && <Notice>Ton coffre n&apos;est pas renseigné : au-delà de 3 bagages, tu réponds toi-même. Indique sa taille dans <Link href="/espace/profil/vehicules" className={inline}>ta voiture</Link>.</Notice>}
        {!s.city && <Notice>Indique ta ville dans <Link href="/espace/profil" className={inline}>ton profil</Link> : elle sert à savoir quels départs sont près de chez toi.</Notice>}
        <InstantForm leadH={s.leadH} />
        <section aria-labelledby="quand" className="grid gap-3">
          <h2 id="quand" className="text-xl">Tu gardes la main</h2>
          <ul className="grid list-disc gap-2 pl-5 text-muted">
            <li>Rien n&apos;est confirmé pendant une course, une absence ou un rendez-vous de ton <Link href="/espace/agenda" className={inline}>agenda</Link>. Le temps de route entre deux courses est compté.</li>
            <li>Un départ loin de tes villes, ou plus de passagers ou de bagages que ta voiture, attend ta réponse.</li>
            <li>Un empêchement ? « Je ne peux pas la faire », sur la fiche de la course, la propose à tous tes collègues.</li>
          </ul>
        </section>
      </>}
    </main>
  );
}
