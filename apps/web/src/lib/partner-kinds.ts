/** Types de partenaires apporteurs (utilisable côté navigateur). */
export type PartnerKind =
  | "hotel" | "restaurant" | "agence" | "tour_operateur" | "guide" | "secretariat_medical" | "ehpad" | "camping" | "concession" | "autre";

export const PARTNER_KINDS: Record<PartnerKind, string> = {
  hotel: "Hôtel", restaurant: "Restaurant", agence: "Agence de voyages", tour_operateur: "Tour-opérateur", guide: "Guide",
  secretariat_medical: "Secrétariat médical", ehpad: "EHPAD", camping: "Camping", concession: "Concession auto ou moto", autre: "Autre",
};
