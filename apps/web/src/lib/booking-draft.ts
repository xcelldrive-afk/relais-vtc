/**
 * Trajet commencé sur une page publique, repris par /reserver. Gardé dans la mémoire de la page seulement :
 * ni dans l'adresse, ni dans le navigateur, ni envoyé à un outil de mesure. Un rechargement l'efface.
 */
import type { Place } from "./address-search";

export type BookingDraft = { from: Place | null; to: Place | null; pickupAt: string };
let draft: BookingDraft | null = null;
export const keepBookingDraft = (d: BookingDraft): void => { draft = d; };
export const peekBookingDraft = (): BookingDraft | null => draft;
export const clearBookingDraft = (): void => { draft = null; };
