/** Mots et couleurs des devis et factures : une seule source pour la liste, la fiche et la page du client. */
import type { FreeKind, FreeReason, FreeState } from "./free";

export const FREE_KIND: Record<FreeKind, string> = { devis: "Devis", facture: "Facture", avoir: "Avoir" };
export const FREE_STATE: Record<FreeState, string> = {
  brouillon: "Brouillon", attente: "En attente de réponse", accepte: "Accepté", expire: "Expiré", impayee: "À encaisser", retard: "En retard", payee: "Payée", annulee: "Annulée par un avoir", avoir: "Émis",
};
export const FREE_TONE: Record<FreeState, string> = {
  brouillon: "bg-sunken text-ink", attente: "bg-sunken text-ink", accepte: "bg-brand-soft text-brand", expire: "bg-accent-soft text-ink", impayee: "bg-sunken text-ink", retard: "bg-accent-soft text-ink",
  payee: "bg-brand-soft text-brand", annulee: "bg-sunken text-ink", avoir: "bg-sunken text-ink",
};
/** À suivre : ce qui attend une action du chauffeur ou du client. */
export const isPending = (s: FreeState) => ["brouillon", "attente", "impayee", "retard"].includes(s);

export const FREE_MESSAGES: Record<FreeReason, string> = {
  client: "Indique le nom du client ou de l'entreprise.",
  address: "Adresse du client : rue, code postal et ville.",
  siret: "SIREN ou SIRET du client : 9 ou 14 chiffres.",
  vat: "Numéro de TVA du client : le code du pays, puis le numéro.",
  date: "Choisis une date de prestation valable.",
  lines: "Vérifie les lignes : une désignation, une quantité et un prix pour chacune.",
  terms: "Vérifie la durée de validité, le délai de paiement et la référence de commande.",
  note: "La note est trop longue : 1 000 caractères au plus.",
  issued: "Ce document est déjà émis : il ne se modifie plus.",
  not_found: "Ce document est introuvable.",
  seller: "Complète d'abord les informations de ta société dans Ma facturation.",
  total: "Le total doit être supérieur à zéro.",
  invoice: "Une facture demande l'adresse du client et la date de la prestation.",
  limit: "Tu as déjà 100 brouillons : supprime ceux qui ne servent plus.",
  expired: "Ce devis a expiré. Demandez-en un nouveau à votre chauffeur.",
  name: "Indiquez votre nom et votre prénom.",
};
