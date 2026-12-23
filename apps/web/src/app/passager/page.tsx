import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { passengerClientLink } from "@/lib/client-links";
import { isDriverPilot } from "@/lib/pilot-config";
import { LinkForm, UnlinkForm } from "./link-form";
export const metadata:Metadata={title:"Mon espace passager",robots:{index:false,follow:false}};
export default async function PassengerPage(){
  await connection();
  if(!isDriverPilot(process.env))notFound();
  const user=await getCurrentUser();
  if(!user)redirect("/connexion");
  let info:Awaited<ReturnType<typeof passengerClientLink>>=null;
  let unavailable=false;
  if(user.emailVerified){
    try{info=await passengerClientLink(user.id);}catch{unavailable=true;}
  }
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    <header className="grid gap-2 rounded-3xl bg-ink p-5 text-surface">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Relais VTC · Pilote</p>
      <h1 className="font-display text-3xl font-bold">Mon espace passager</h1>
      <p className="text-sm opacity-90">Gère le rattachement à ton chauffeur de confiance.</p>
    </header>
    {!user.emailVerified?<div className="rounded-2xl bg-accent-soft p-4 text-sm">Confirme ton adresse e-mail avant de rattacher ton compte. <Link href="/connexion" className="font-bold underline">Revenir à la connexion</Link>.</div>:
      unavailable?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Rattachement indisponible. Vérifie la configuration du pilote.</p>:
      info?<><section className="grid gap-2 rounded-3xl border border-line bg-raised p-5"><p className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">Compte rattaché</p><h2 className="font-display text-2xl font-bold">{info.company}</h2><p className="text-sm text-muted">Ton rattachement est confirmé. Les réservations autonomes liées au compte seront activées dans une étape suivante.</p></section><UnlinkForm/></>:<LinkForm/>}
  </main>;
}
