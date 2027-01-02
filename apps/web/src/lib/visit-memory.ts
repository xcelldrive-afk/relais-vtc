/** Arrivée de la personne, gardée dans la mémoire de la page seulement. Un rechargement l'oublie. */
import type { VisitSource } from "./visit-source";
export type Visit = { source: VisitSource; page: string };
let visit: Visit | null = null;
export const rememberVisit = (v: Visit): void => { visit ??= v; };
export const currentVisit = (): Visit | null => visit;
