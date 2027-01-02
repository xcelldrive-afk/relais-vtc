import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { btn, group, Notice, PageHead, Row } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { SpaceSwitch } from "@/components/space-switch";
import { PassengerInstall } from "@/components/passenger-install";
import { PassengerRepeatCard } from "@/components/passenger-repeat-card";
import { selectRepeatSpotlight } from "@/lib/passenger-repeat";
import { PassengerHomeSummary,selectPassengerSpotlight } from "@/components/passenger-home-summary";
import { passengerBookings } from "@/lib/passenger-bookings";
import { pilotPaymentStates } from "@/lib/payments/required-payment-server";
import { isPilotCheckoutEnabled } from "@/lib/payments/pilot-checkout";
import { readPendingClientInvite,pendingInviteReference } from "@/lib/pending-client-invite";
import { passengerClientLink,previewClientInvite } from "@/lib/client-links";
import { getPublicDriver } from "@/lib/public-booking";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp } from "@/lib/pilot-config";
import { LinkForm, UnlinkForm,PendingInvitationForm,PendingInvitationUnavailable } from "./link-form";
export const metadata:Metadata={title:"Mon espace passager",robots:{index:false,follow:false},referrer:"no-referrer",manifest:"/manifest-passager.webmanifest"};
export default async function PassengerPage(){
  await connection();
  if(!hasFullApp(process.env))notFound();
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
  const firstName=user.name?.trim().split(/\s+/)[0];
  return <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-8 px-5 py-6 sm:py-10">
    <PageHead title={firstName?`Bonjour ${firstName}`:"Mon espace passager"} lead="Votre espace passager" actions={identity&&<Link href="/reserver" className={btn.primary}><Icon name="plus"/>Réserver un trajet</Link>}/>
    {identity&&spotlight&&<PassengerHomeSummary history={history} spotlight={spotlight} payment={payments[spotlight.reference]} checkoutEnabled={isPilotCheckoutEnabled(process.env)}/>}
    {!identity?<Notice>Confirmez votre adresse e-mail ou votre numéro de téléphone avant de rattacher votre compte. <Link href="/connexion?espace=passager" className="font-semibold underline">Revenir à la connexion</Link></Notice>:
      unavailable?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Rattachement indisponible. Réessayez dans un instant.</p>:
      info?<section aria-labelledby="mon-chauffeur" className="grid gap-3"><h2 id="mon-chauffeur" className="text-xl">Votre chauffeur</h2><div className="grid gap-4 rounded-2xl border border-line bg-raised p-5"><div><p className="font-display text-2xl font-medium">{info.company}</p><p className="mt-1 text-sm text-muted">Compte rattaché. Vos demandes lui sont adressées en premier.</p></div>{bookingReady?<Link href="/reserver" className={btn.secondary}>Réserver avec mon chauffeur</Link>:<p className="text-sm text-muted">La réservation en ligne de ce chauffeur est indisponible pour le moment.</p>}
        <details className="border-t border-hairline pt-1"><summary className="min-h-11 cursor-pointer content-center text-sm text-muted">Gérer le rattachement</summary><UnlinkForm/></details></div>{pending&&<PendingInvitationUnavailable linked/>}</section>:pending?invitedCompany?<PendingInvitationForm key={pendingInviteReference(pending)} company={invitedCompany} invitationReference={pendingInviteReference(pending)}/>:<PendingInvitationUnavailable phone={pending.kind==="phone"}/>:<LinkForm/>}
    {recent&&<PassengerRepeatCard ride={recent}/>}
    {identity&&!spotlight&&<PassengerHomeSummary history={history} spotlight={null} checkoutEnabled={false}/>}
    {identity&&<div className={group}><Row href="/passager/adresses" detail="Domicile, travail et vos autres lieux">Mes adresses</Row></div>}
    {identity && (info||!pending) && <PassengerInstall/>}
    {user.emailVerified && !user.verifiedPhone && <Link href="/connexion/telephone?mode=associer" className={btn.quiet}>Associer un téléphone à mon compte</Link>}
    <SpaceSwitch label="Passer à l’espace chauffeur"/>
  </main>;
}
