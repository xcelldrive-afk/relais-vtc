export const EXPENSE_LABELS = {
  carburant: "Carburant ou recharge", peage: "Péage", stationnement: "Stationnement", entretien: "Entretien et réparations", lavage: "Lavage",
  assurance: "Assurance", vehicule: "Location ou crédit du véhicule", telephone: "Téléphone et abonnements", cotisations: "Cotisations et impôts", repas: "Repas", autre: "Autre",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_LABELS;
export const isExpenseCategory = (v: string): v is ExpenseCategory => Object.hasOwn(EXPENSE_LABELS, v);
