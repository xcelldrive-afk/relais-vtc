export const maintenanceKinds={entretien:"Entretien / révision",reparation:"Réparation",pneumatiques:"Pneumatiques",controle:"Contrôle / diagnostic",autre:"Autre intervention"} as const;
export type MaintenanceKind=keyof typeof maintenanceKinds;
