import type { RequestState } from "./actions";

/** Mémoire de la tentative, limitée à l'onglet. Aucun stockage persistant des coordonnées. */
export type PilotSubmission = { requestId: string | null; retry: FormData | null };
type Send = (previous: RequestState, data: FormData) => Promise<RequestState>;
const copy = (data: FormData) => { const result = new FormData(); for (const [k,v] of data.entries()) result.append(k,v); return result; };

export async function sendPilotSubmission(session: PilotSubmission, previous: RequestState, form: FormData, send: Send, uuid: () => string): Promise<RequestState> {
  if (previous?.conflict || previous?.confirmationHref) return previous;
  try { session.requestId ??= uuid(); } catch {
    return { error: "La demande n’a pas été envoyée. Réessayez sans quitter la page." };
  }
  // En cas de coupure, les champs peuvent être désactivés et donc absents du nouveau FormData.
  // Rejouer strictement le corps d'origine, comme l'exige l'empreinte de la demande dans la base.
  const payload = session.retry ? copy(session.retry) : copy(form);
  payload.set("requestId", session.requestId);
  const quote = previous?.quoteUpdate && previous.rideKey === payload.get("ride")
    ? { quoteUpdate: previous.quoteUpdate, rideKey: previous.rideKey } : {};
  let response: RequestState;
  try { response = await send(previous, copy(payload)); } catch { response = null; }
  if (!response || response.deliveryUnknown || (!response.error && !response.confirmationHref && !response.quoteUpdate)) {
    session.retry = copy(payload);
    return { ...quote, deliveryUnknown: true, error: "La réception de votre demande n’a pas pu être confirmée. Utilisez « Vérifier mon envoi » sans quitter cette page. Si elle n’a pas été reçue, elle sera transmise une seule fois." };
  }
  session.retry = null;
  // Conserver un prix accepté plus récent en cas d'erreur de validation connue, sur le même trajet uniquement.
  return response.error && !response.quoteUpdate && !response.conflict ? { ...quote, ...response } : response;
}
