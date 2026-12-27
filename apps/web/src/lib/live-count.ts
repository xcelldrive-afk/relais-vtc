/** Compteur de notifications en direct : nouvelle valeur, et faut-il mettre la page à jour ? */
export function nextLiveState(prev: number, next: number): { count: number; refresh: boolean } {
  if (!Number.isInteger(next) || next < 0) return { count: prev, refresh: false };
  return { count: next, refresh: next > prev };
}
