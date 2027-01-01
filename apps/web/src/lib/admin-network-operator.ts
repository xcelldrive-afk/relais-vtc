/** Le statut est une déclaration privée de l’administrateur, pas une connexion au fournisseur. */
export const OPERATOR_STAGES={prospect:"Prospect",applied:"Candidature envoyée",approved:"Accord confirmé (manuel)",paused:"En pause"} as const;
export type OperatorStage=keyof typeof OPERATOR_STAGES;
export function isOperatorStage(v:unknown):v is OperatorStage{return typeof v==="string"&&Object.hasOwn(OPERATOR_STAGES,v);}
