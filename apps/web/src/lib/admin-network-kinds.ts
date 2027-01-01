export const NETWORK_KINDS = { driver: "Chauffeur", operator: "Opérateur / plateforme", referrer: "Apporteur d’affaires", assistance: "Assistance / assurance", business: "Entreprise", other: "Autre partenaire" } as const;
export type NetworkKind = keyof typeof NETWORK_KINDS;
export const isNetworkKind = (value: string): value is NetworkKind => Object.hasOwn(NETWORK_KINDS,value);
