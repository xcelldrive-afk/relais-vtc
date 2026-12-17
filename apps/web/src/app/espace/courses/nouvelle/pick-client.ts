export type MatchedClient = { id: string; fullName: string; rideCount: number };
export type ClientChoice = { kind: "existing"; client: MatchedClient } | { kind: "new"; fullName: string; phone: string };

/**
 * Client du formulaire après un collage : un client reconnu remplace le choix ; un message sans nom
 * ni téléphone garde le client déjà choisi (par exemple depuis sa fiche) ; sinon, nouveau client.
 */
export function pickClient(
  current: ClientChoice, matched: MatchedClient | null, draft: { clientName: string | null; clientPhone: string | null },
): ClientChoice {
  if (matched) return { kind: "existing", client: matched };
  if (!draft.clientName && !draft.clientPhone) return current;
  return { kind: "new", fullName: draft.clientName ?? "", phone: draft.clientPhone ?? "" };
}
