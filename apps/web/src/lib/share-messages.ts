export const SHARE_MESSAGES: Record<string, string> = {
  not_verified: "Ta fiche doit être vérifiée par XCELL pour partager et recevoir des courses.",
  too_late: "La course commence dans moins d'une heure : appelle directement un collègue.",
  not_shareable: "Cette course ne peut plus être partagée.",
  commission: "Choisis une commission autorisée (5 à 20 %, ou 0 % si disponible).",
  expired: "Cette proposition a expiré.",
  taken: "Un collègue a déjà pris cette course.",
  option: "Il te manque une option demandée pour cette course.",
  seats: "Tes véhicules n'ont pas assez de places pour cette course.",
  colleague_seats: "Ce collègue n'a pas de véhicule avec assez de places pour cette course. Choisis-en un autre ou propose-la à tout le réseau.",
  colleague_option: "Ce collègue ne propose pas une option demandée pour cette course. Choisis-en un autre ou propose-la à tout le réseau.",
  same_group: "Tu as déjà un véhicule de ce groupe à cette heure. Laisse celui-ci à un collègue.",
  not_found: "Cette proposition n'est plus disponible.",
};

/** La proposition n'existe plus : le bouton « Accepter » n'a plus de sens. */
export const OFFER_GONE: ReadonlySet<string> = new Set(["expired", "taken", "not_found"]);
