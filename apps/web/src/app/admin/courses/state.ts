import type { AdminOrder } from "@/lib/orders/admin";

const waiting = (o: AdminOrder) => o.offers.filter((x) => x.status === "offered").length;
export const orderState = (o: AdminOrder): string => o.status === "searching" ? (waiting(o) > 0 ? `Proposée à ${waiting(o)} chauffeur${waiting(o) > 1 ? "s" : ""}` : "À toi de trouver un chauffeur")
  : o.status === "assigned" ? o.driver ?? "Chauffeur trouvé" : o.status === "external" ? `${o.external?.company ?? "Chauffeur"}, hors réseau` : o.status === "done" ? "Terminée" : o.cancelledBy === "client" ? "Annulée par le client" : "Annulée par XCELL";
