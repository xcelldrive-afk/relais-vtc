import "server-only";
import {renderSectionsPdf} from "@/lib/documents/render";
import type {Section} from "@/lib/documents/layout";

export type PassengerTripSummary={reference:string;pickupAt:Date;pickup:string;dropoff:string;company:string};

/** Récapitulatif informatif, distinct d'une facture ou d'un bon réglementaire.
 * Le statut est celui enregistré et l'heure celle prévue, pas un horodatage réel. */
export function tripSummarySections(trip:PassengerTripSummary):Section[]{
  const planned=new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(trip.pickupAt);
  return [
    {lines:["Relais VTC · Récapitulatif de trajet",trip.reference],emphasis:"title"},
    {lines:["PILOTE — document informatif sans valeur comptable"],emphasis:"warning"},
    {heading:"État du dossier",lines:["Déclarée terminée dans Relais VTC",`Prise en charge prévue : ${planned} (heure de Paris)`]},
    {heading:"Itinéraire prévu",lines:[`Départ : ${trip.pickup}`,`Arrivée : ${trip.dropoff}`]},
    {heading:"Chauffeur référent",lines:[trip.company,"Le référent n'est pas nécessairement le chauffeur qui a réalisé le trajet."]},
    {lines:["Ce récapitulatif ne constitue ni facture ni preuve de paiement. Il ne certifie pas les horaires réels ni l'exécution du transport. Pour un justificatif comptable, contactez votre prestataire."],emphasis:"small"}
  ];
}
export async function buildTripSummaryPdf(trip:PassengerTripSummary,createdAt=new Date()):Promise<Uint8Array>{
  const pdf=await renderSectionsPdf(tripSummarySections(trip),{title:`Récapitulatif de trajet - ${trip.reference}`,author:"Relais VTC",createdAt});
  return pdf.save({useObjectStreams:false});
}
