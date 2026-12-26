/** Motifs d'un problème de course ; mêmes valeurs que la migration 0100. */
export const ISSUE_KINDS = ["lost_item", "driver_absent", "price", "service", "other"] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];

/** Vus par le client (vouvoiement). */
export const CLIENT_ISSUE_LABELS: Record<IssueKind, string> = {
  lost_item: "J’ai oublié un objet",
  driver_absent: "Le chauffeur n’est pas venu",
  price: "Le prix ou la facture",
  service: "Le déroulement de la course",
  other: "Autre demande",
};
/** Vus par le chauffeur et l'administrateur. */
export const ISSUE_LABELS: Record<IssueKind, string> = {
  lost_item: "Objet oublié", driver_absent: "Chauffeur non venu", price: "Prix ou facture", service: "Déroulement de la course", other: "Autre demande",
};
/** « Pas venu » n'a pas de sens après une course terminée, « objet oublié » n'en a pas si le client n'est pas monté. */
export const issueKindsFor = (rideStatus: string): readonly IssueKind[] =>
  ISSUE_KINDS.filter((k) => (k === "driver_absent" ? !["completed", "on_board"].includes(rideStatus) : k !== "lost_item" || ["completed", "on_board"].includes(rideStatus)));
