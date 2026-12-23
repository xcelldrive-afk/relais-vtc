export const vehicleDocumentKinds={carte_grise:"Carte grise",assurance_vehicule:"Assurance du véhicule",controle_technique:"Contrôle technique"} as const;
export type VehicleDocumentKind=keyof typeof vehicleDocumentKinds;
export const vehicleDocumentStates={uploading:"Envoi interrompu ou en cours",submitted:"Déposée · à vérifier",approved:"Validée",rejected:"Refusée"} as const;
export type VehicleDocumentStatus=keyof typeof vehicleDocumentStates;
