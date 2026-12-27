/** Moyens de règlement notés par le chauffeur ; mêmes valeurs que la migration 0105. */
export const PAYMENT_METHODS = { especes: "Espèces", carte: "Carte", virement: "Virement", cheque: "Chèque", autre: "Autre" } as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;
export const isPaymentMethod = (v: unknown): v is PaymentMethod => typeof v === "string" && Object.hasOwn(PAYMENT_METHODS, v);
