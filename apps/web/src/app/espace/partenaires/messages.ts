import type { PartnerField } from "@/lib/partners";

export const PARTNER_MESSAGES: Record<PartnerField, string> = {
  name: "Nom du partenaire : entre 2 et 120 caractères.",
  kind: "Choisis le type de partenaire.",
  phone: "Téléphone illisible (ex. 02 40 00 00 00).",
  email: "E-mail : adresse invalide.",
  commission: "Commission : un nombre entre 5 et 15 (ex. 10 ou 7,5).",
  notes: "Notes : 1000 caractères au plus.",
};
