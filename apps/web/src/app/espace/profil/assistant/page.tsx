import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Back, PageHead } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { whatsAppPreferenceEnabled } from "@/lib/drivers/whatsapp-preference";
import { getWhatsAppPreference } from "@/lib/drivers/whatsapp-settings";
import { WhatsAppPreferenceForm } from "./preference-form";

export const metadata: Metadata = { title: "Assistant de réservation", robots: { index: false, follow: false } };

export default async function AssistantSettingsPage() {
  await connection();
  if (!whatsAppPreferenceEnabled(process.env)) notFound();
  const id = await driverIdOrRedirect();
  let optedIn: boolean;
  try { optedIn = await getWhatsAppPreference(id); }
  catch {
    return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8"><Back href="/espace/profil">Mon profil</Back><PageHead title="Assistant de réservation"/><p role="alert" className="rounded-xl border border-line p-4">Impossible de vérifier ton réglage. Réessaie plus tard.</p></main>;
  }
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    <Back href="/espace/profil">Mon profil</Back>
    <PageHead title="Assistant de réservation" lead="Choisis les canaux que tu souhaites utiliser pour tes demandes clients."/>
    <WhatsAppPreferenceForm key={String(optedIn)} optedIn={optedIn} />
  </main>;
}
