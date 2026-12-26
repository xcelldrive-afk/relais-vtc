/**
 * Limite simple par visiteur, en mémoire (par instance du serveur) : protège les calculs payants (itinéraires Google)
 * contre les envois en boucle. Ce n'est pas une barrière absolue : à compléter par une règle du pare-feu Vercel.
 */
export function createLimiter({ max, windowMs, maxKeys = 5000 }: { max: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, number[]>();
  return (key: string, now: number = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.delete(key);
    hits.set(key, recent);
    while (hits.size > maxKeys) hits.delete(hits.keys().next().value as string);
    return true;
  };
}

/** Adresse du visiteur telle que transmise par l'hébergeur. */
export function clientKey(h: Headers): string {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip")?.trim() || "inconnu";
}

/** 30 calculs d'itinéraire par visiteur et par 10 minutes. */
export const allowRouteEstimate = createLimiter({ max: 30, windowMs: 10 * 60 * 1000 });

/** Lecture IA : 15 demandes par chauffeur et par 10 minutes, par instance. */
export const allowIntake = createLimiter({ max: 15, windowMs: 10 * 60 * 1000 });

/** Document reçu par lien privé : 30 téléchargements ou accords par visiteur et par 10 minutes. */
export const allowPublicDocument = createLimiter({ max: 30, windowMs: 10 * 60 * 1000 });
