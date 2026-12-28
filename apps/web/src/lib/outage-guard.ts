/**
 * Après un échec, on n'attend pas de nouveau à chaque visite. Un seul trajet sans réponse ne fait taire que lui ;
 * trois échecs de suite sont une panne du service : on le laisse tranquille pour tous les trajets.
 */
const PAUSE = 5 * 60_000, OUTAGE = 3;
export function outageGuard(now: () => number = Date.now) {
  const until = new Map<string, number>();
  let all = 0, row = 0;
  return {
    quiet: (key: string): boolean => now() < all || now() < (until.get(key) ?? 0),
    ok(key: string) { row = 0; until.delete(key); },
    failed(key: string) { until.set(key, now() + PAUSE); if (++row >= OUTAGE) { all = now() + PAUSE; row = 0; } },
  };
}
