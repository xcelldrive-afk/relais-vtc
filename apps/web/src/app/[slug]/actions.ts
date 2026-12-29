"use server";

import type { QuoteLine } from "@relais/shared";
import type {RouteSource} from "@/lib/route";
import { scheduleAlerts } from "@/lib/alerts";
import { noteBookingVisit } from "@/lib/acquisition";
import { headers } from "next/headers";
import { field, type FormState } from "@/lib/form-state";
import { estimatePublicRide, isPublicRequestId, PublicBookingError, PublicQuoteChanged, submitPublicRequest, type PublicBookingReason } from "@/lib/public-booking";
import { allowRouteEstimate, clientKey } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import { passengerClientLink } from "@/lib/client-links";
import { hasFullApp,isAccountBookingEnabled } from "@/lib/pilot-config";
import {passengerTransportNote} from "@/lib/passenger-transport-note";

const MESSAGES: Record<PublicBookingReason, string> = {
  not_found: "Ce chauffeur ne prend pas de réservation en ligne pour le moment.",
  pickup: "Choisissez une adresse de départ en France dans la liste.",
  dropoff: "Choisissez une adresse d'arrivée en France dans la liste.",
  pickupAt: "Choisissez une date et une heure au moins une heure à l'avance.",
  returnAt: "Le retour doit partir après la fin de l’aller.",
  passengers: "Ce véhicule n'a pas assez de places pour ce nombre de passagers.",
  luggage: "Indiquez entre 0 et 10 bagages.",
  options: "Une option demandée n'est pas proposée par ce chauffeur.",
  clientName: "Indiquez votre nom.",
  phone: "Indiquez un numéro de téléphone valide, pour que le chauffeur puisse vous joindre.",
  email: "L'adresse e-mail n'est pas valide.",
  message: "Votre message est trop long (500 caractères au plus).",
  bot: "La demande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.",
  too_many: "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Le chauffeur vous recontacte.",
  form: "Indiquez le départ et l'arrivée.",
  request_invalid: "Rechargez la page avant de réessayer.",
  account_link: "Votre rattachement ne peut pas être vérifié. Revenez dans votre espace passager sans créer une nouvelle demande.",
  request_reused: "Une demande a déjà été faite depuis ce formulaire avec d’autres informations. Pour une nouvelle demande, rechargez la page.",
  unavailable: "Le chauffeur n'est pas disponible à cette date. Choisissez une autre date ou un autre chauffeur.",
};

export type EstimateState = { totalCents: number; lines: QuoteLine[]; routeSource: RouteSource; instant?: boolean } | { error: string };

export async function estimateAction(slug: string, ride: unknown,networkRequested=false): Promise<EstimateState> {
  if (!allowRouteEstimate(clientKey(await headers()))) return { error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." };
  try {
    if (networkRequested) {
      if (!hasFullApp(process.env)) return {error:MESSAGES.account_link};
      const identity=passengerIdentity(await getCurrentUser());
      if (!identity || (await passengerClientLink(identity.id))?.slug !== slug) return {error:MESSAGES.account_link};
    }
    const e = networkRequested ? await estimatePublicRide(slug,ride,undefined,true) : await estimatePublicRide(slug, ride);
    return { totalCents: e.totalCents, lines: e.lines, routeSource: e.routeSource, ...(e.instant ? { instant: true } : {}) };
  } catch (e) {
    if (e instanceof PublicBookingError) return { error: MESSAGES[e.reason] };
    throw e;
  }
}

export type RequestState = ({ confirmationHref?: string; quoteUpdate?: Exclude<EstimateState, { error: string }>; rideKey?: string; deliveryUnknown?: true; conflict?: true } & NonNullable<FormState>) | null;

export async function submitRequestAction(_prev: RequestState, form: FormData): Promise<RequestState> {
  const rideKey = field(form, "ride");
  const slug = field(form, "slug");
  let ride: Record<string, unknown>;
  try {
    ride = JSON.parse(rideKey) as Record<string, unknown>;
    if (!ride || typeof ride !== "object") throw new Error();
  } catch {
    return { error: MESSAGES.form };
  }
  const requestId = field(form, "requestId");
  if (!isPublicRequestId(requestId)) return { error: MESSAGES.request_invalid };
  const rawTotal = field(form, "displayedTotal");
  const source = field(form, "displayedRouteSource");
  const displayedQuote = /^\d{1,12}$/.test(rawTotal) && (source === "google" || source === "ign" || source === "estimation")
    ? { totalCents: Number(rawTotal), routeSource: source }
    : undefined;
  const transport=passengerTransportNote({pilot:hasFullApp(process.env),flight:field(form,"flight"),train:field(form,"train"),
    arrivalDate:field(form,"transportArrivalDate"),location:field(form,"transportLocation"),departureDate:field(form,"transportDepartureDate"),message:field(form,"message")});
  if("error" in transport)return {error:transport.error};
  const message=transport.message;
  // Le vol ou le train du retour va avec le trajet retour, jamais avec l'aller.
  let returnMessage:string|undefined;
  if(typeof ride.returnAt==="string"){
    const back=passengerTransportNote({pilot:hasFullApp(process.env),flight:field(form,"returnFlight"),train:field(form,"returnTrain"),arrivalDate:"",location:"",departureDate:"",message:field(form,"message")});
    if("error" in back)return {error:back.error};
    returnMessage=back.message;
  }
  let linkedAccountId: string | undefined;
  let historyAccountId: string | undefined;
  const mode=field(form,"accountBooking");
  const historyEnabled=isAccountBookingEnabled(process.env);
  if(mode==="unlinked"&&!historyEnabled)return {error:MESSAGES.account_link};
  if(historyEnabled&&mode!=="yes"){
    try{
      const session=await getCurrentUser();
      if(session){
        const account=passengerIdentity(session);
        if(!account||mode!=="unlinked"||await passengerClientLink(account.id))return {error:MESSAGES.account_link};
        historyAccountId=account.id;
      }else if(mode==="unlinked")return {error:MESSAGES.account_link};
    }catch{return {error:MESSAGES.account_link};}
  }
  if (mode === "yes") {
    if (!hasFullApp(process.env)) return { error: MESSAGES.account_link };
    try {
      const account = passengerIdentity(await getCurrentUser());
      if (!account) return { error: MESSAGES.account_link };
      const link = await passengerClientLink(account.id);
      if (link?.slug !== slug) return { error: MESSAGES.account_link };
      linkedAccountId = account.id;
    } catch { return { error: MESSAGES.account_link }; }
  }
  const networkRequested = field(form, "networkPreference") === "network";
  if (networkRequested && !linkedAccountId) return { error: MESSAGES.account_link };
  let reference: string;
  let trackingToken: string | null;
  try {
    const payload = {
      ...(ride as object),
      displayedQuote,
      requestId,
      clientName: field(form, "clientName"),
      phone: field(form, "phone"),
      email: field(form, "email"),
      message,
      ...(returnMessage !== undefined ? { returnMessage } : {}),
      website: field(form, "website"),
      startedAt: field(form, "startedAt"),
      partnerCode: field(form, "partnerCode"),
      channel: field(form, "channel"),
    } as Parameters<typeof submitPublicRequest>[1];
    ({ reference, trackingToken } = historyAccountId ? await submitPublicRequest(slug,payload,undefined,undefined,false,historyAccountId) : linkedAccountId ? (networkRequested ? await submitPublicRequest(slug, payload, undefined, linkedAccountId, true) : await submitPublicRequest(slug, payload, undefined, linkedAccountId)) : await submitPublicRequest(slug, payload));
  } catch (e) {
    if (e instanceof PublicQuoteChanged) {
      const { totalCents, lines, routeSource } = e.quote;
      return { quoteUpdate: { totalCents, lines, routeSource }, rideKey };
    }
    if (e instanceof PublicBookingError) {
      if (e.reason === "request_reused" && hasFullApp(process.env)) {
        return { conflict: true, error: "Une demande différente existe déjà pour cette tentative. Ne recommencez pas : contactez le chauffeur pour vérifier votre demande." };
      }
      return { error: MESSAGES[e.reason] };
    }
    throw e;
  }
  scheduleAlerts();
  // Après l'enregistrement, et sans jamais le bloquer : famille de source et page d'arrivée, sans donnée du passager.
  await noteBookingVisit(reference, field(form, "visitSource"), field(form, "visitPage"));
  const suivi = trackingToken ? `&suivi=${encodeURIComponent(trackingToken)}` : "";
  return { confirmationHref: `/${encodeURIComponent(slug)}/merci?ref=${encodeURIComponent(reference)}${suivi}` };
}
