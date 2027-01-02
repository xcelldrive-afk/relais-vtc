import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Back, Notice } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getXcellRides } from "@/lib/orders/driver";
import { XcellRidesForm } from "./form";
import {qaDriverAllowed} from "@/lib/orders/qa-dispatch";
import { GpsAvailable } from "./gps-available";

export const metadata: Metadata = { title: "Courses XCELL", robots: { index: false, follow: false } };

export default async function XcellRidesPage() {
  await connection();
  const id=await driverIdOrRedirect();
  const on = await getXcellRides(id);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-8">
      <Back href="/espace/profil">Mon profil</Back>
      <h1 className="text-[2rem] leading-[1.1] sm:text-[2.5rem]">Courses XCELL</h1>
      <p className="text-muted">XCELL confirme la course au client, puis la propose en même temps aux chauffeurs les plus proches. Le premier qui accepte la prend.</p>
      {on === null ? <Notice>Ce réglage n’est pas encore ouvert.</Notice> : <>
        <XcellRidesForm on={on} />
        <GpsAvailable allowed={on&&qaDriverAllowed(process.env,id)} />
        <ul className="grid list-disc gap-2 pl-5 text-muted">
          <li>Tu vois le trajet et ce que tu gagnes avant d’accepter. Tu restes libre de refuser.</li>
          <li>Le client te règle directement. XCELL compte une commission de 15 %.</li>
          <li>Pour les réservations anticipées, « près de chez toi » se mesure depuis <Link href="/espace/profil" className="font-semibold underline">ta ville et les villes de ton profil</Link>. Le mode GPS volontaire ci-dessus prépare les propositions de proximité en direct.</li>
        </ul>
      </>}
    </main>
  );
}
