export const vehicleDocumentKinds={carte_grise:"Carte grise",assurance_vehicule:"Assurance du véhicule",controle_technique:"Contrôle technique"} as const;
export type VehicleDocumentKind=keyof typeof vehicleDocumentKinds;
export const vehicleDocumentStates={uploading:"Envoi interrompu ou en cours",submitted:"Déposée · à vérifier",approved:"Validée",rejected:"Refusée"} as const;
export type VehicleDocumentStatus=keyof typeof vehicleDocumentStates;
export const vehicleComplianceLabels={missing:"À déposer",uploading:"Envoi non confirmé",submitted:"À vérifier",rejected:"Refusée",approved:"Validée",not_yet_due:"Non exigible",date_missing:"Date à compléter",expired:"Échue",expiring:"À renouveler dans les 30 jours",identity_changed:"Identité véhicule modifiée"} as const;
export type VehicleComplianceState=keyof typeof vehicleComplianceLabels;
export type VehicleCompliance={vehicleId:string;make:string;model:string;plate:string|null;active:boolean;firstInspectionDue?:string|null;states:Record<VehicleDocumentKind,VehicleComplianceState>};
