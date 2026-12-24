import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard } from "@/components/form";
import { getCurrentUser, NoDriverProfileError, requireDriverId } from "@/lib/auth";
import { isDriverPilot } from "@/lib/pilot-config";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Complète ta fiche" };

async function Gate() {
  await connection(); // page rendue à la demande : elle lit la session
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  let hasProfile = true;
  try {
    await requireDriverId();
  } catch (e) {
    if (!(e instanceof NoDriverProfileError)) throw e;
    hasProfile = false;
  }
  if (hasProfile) redirect("/espace");
  return (
    <AuthCard title={`Bienvenue ${user.name.split(" ")[0]} !`} intro="Dernière étape : ta société. XCELL vérifiera ensuite ta carte VTC et ton assurance.">
      {isDriverPilot(process.env) && (
        <div className="grid gap-2"><Link href="/passager" className="font-semibold text-brand underline">Je suis passager</Link><Link href="/entreprises" className="font-semibold text-brand underline">Je me connecte pour une entreprise, sans créer de fiche chauffeur</Link></div>
      )}
      <ProfileForm />
    </AuthCard>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<RelaisLoader className="px-5 py-8" />}>
      <Gate />
    </Suspense>
  );
}
