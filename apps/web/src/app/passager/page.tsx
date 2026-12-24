import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { PassengerInstall } from "@/components/passenger-install";
import { PassengerRepeatCard } from "@/components/passenger-repeat-card";
import { selectRepeatSpotlight } from "@/lib/passenger-repeat";
import { PassengerHomeSummary,selectPassengerSpotlight } from "@/components/passenger-home-summary";
import { passengerBookings } from "@/lib/passenger-bookings";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { isPilotCheckoutEnabled } from "@/lib/payments/pilot-checkout";
import { readPendingClientInvite } from "@/lib/pending-client-invite";
import { passengerClientLink,previewClientInvite } from "@/lib/client-links";
import { getPublicDriver } from "@/lib/public-booking";
import { passengerIdentity } from "@/lib/passenger-identity";
import { isDriverPilot } from "@/lib/pilot-config";
import { LinkForm, UnlinkForm,PendingInvitationForm,PendingInvitationUnavailable } from "./link-form";
export const metadata:Metadata={title:"Mon espace passager",robots:{index:false,follow:false},referrer:"no-referrer",manifest:"/manifest-passager.webmanifest"};
export default async function PassengerPage(){
  await connection();
  if(!isDriverPilot(process.env))notFound();
  const user=await getCurrentUser();
  if(!user)redirect("/connexion?espace=passager");
  const identity=passengerIdentity(user);
  const historyPromise=identity?passengerBookings(identity.id,"upcoming",1).catch(()=>null):Promise.resolve(null);
  let info:Awaited<ReturnType<typeof passengerClientLink>>=null;
  let unavailable=false;
  if(identity){
    try{info=await passengerClientLink(user.id);}catch{unavailable=true;}
  }
  const pending=identity?await readPendingClientInvite():null;
  const invitedCompany=identity&&pending&&!info&&!unavailable?await (identity.phone?previewClientInvite(identity.id,pending.code,identity.email,identity.phone):previewClientInvite(identity.id,pending.code,identity.email)).catch(()=>null):null;
  const history=await historyPromise;
  const spotlight=history?selectPassengerSpotlight(history.items):null;
  const payments:Awaited<ReturnType<typeof pilotPaymentStates>>=identity&&spotlight?await pilotPaymentStates(identity.id,[spotlight.reference]).catch(()=>({})):{};
  const bookingReady = info?.slug ? Boolean(await getPublicDriver(info.slug).catch(()=>null)) : false;
  // No standalone booking from someone else’s history: only the verified account,
  // with an active bookable reference driver, may see the convenience shortcut.
  const past=identity&&bookingReady&&history&&history.counts.past>0?await passengerBookings(identity.id,"past",1).catch(()=>null):null;
  const recent=past?selectRepeatSpotlight(past.items):null;
  return <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-5 px-5 py-8">
    <header className="grid gap-2 rounded-3xl bg-ink p-5 text-surface">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Relais VTC · Pilote</p>
      <h1 className="font-display text-3xl font-bold">Mon espace passager</h1>
      <p className="text-sm opacity-90">Retrouvez vos trajets, vos demandes et votre chauffeur de confiance.</p>
    </header>
    {identity&&<Link href="/reserver" className="relais-action flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-brand px-5 font-display text-lg font-bold text-brand-ink"><span>Nouvelle réservation</span><span aria-hidden>→</span></Link>}
    {identity&&spotlight&&<PassengerHomeSummary history={history} spotlight={spotlight} payment={payments[spotlight.reference]} checkoutEnabled={isPilotCheckoutEnabled(process.env)}/>}
    {!identity?<div className="rounded-2xl bg-accent-soft p-4 text-sm">Confirme ton adresse e-mail ou ton numéro de téléphone avant de rattacher ton compte. <Link href="/connexion?espace=passager" className="font-bold underline">Revenir à la connexion</Link>.</div>:
      unavailable?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Rattachement indisponible. Vérifie la configuration du pilote.</p>:
      info?<><section className="grid gap-2 rounded-3xl border border-line bg-raised p-5"><p className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">Compte rattaché</p><h2 className="font-display text-2xl font-bold">{info.company}</h2><p className="text-sm text-muted">Ton rattachement est confirmé. Les demandes faites depuis ton compte restent rattachées à ta fiche chez ce chauffeur.</p>{bookingReady?<Link href="/reserver" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Réserver avec mon chauffeur</Link>:<p className="text-sm text-muted">La réservation en ligne de ce chauffeur est indisponible pour le moment.</p>}</section><UnlinkForm/>{pending&&<PendingInvitationUnavailable linked/>}</>:pending?invitedCompany?<PendingInvitationForm company={invitedCompany}/>:<PendingInvitationUnavailable phone={pending.kind==="phone"}/>:<LinkForm/>}
    {recent&&<PassengerRepeatCard ride={recent}/>}
    {identity && (info||!pending) && <PassengerInstall/>}
    {identity&&!spotlight&&<PassengerHomeSummary history={history} spotlight={null} checkoutEnabled={false}/>}
    {user.emailVerified && !user.verifiedPhone && <Link href="/connexion/telephone?mode=associer" className="min-h-12 content-center rounded-xl border border-brand px-4 text-center font-semibold text-brand">Associer un téléphone à mon compte</Link>}
  </main>;
}
