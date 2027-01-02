/** Temps restant d'une offre. L'anneau se vide pendant la dernière demi-heure. */
export function countdown(expiresAt: number, now: number): { over: boolean; soon: boolean; share: number; label: string } {
  const s = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  if (!Number.isFinite(s) || s === 0) return { over: true, soon: true, share: 0, label: "Expirée" };
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), two = (n: number) => String(n).padStart(2, "0");
  return { over: false, soon: s <= 600, share: Math.min(1, s / 1800), label: h ? `${h} h ${two(m)}` : `${m}:${two(s % 60)}` };
}
