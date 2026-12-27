/** Le ruban de relais : une course qui passe d'un chauffeur à l'autre. Logo, chargement et repère de l'appli. */
export const RUBAN = "M12 14H27C39 14 39 34 27 34H36";

export function RelaisMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 48 48" fill="none" className={`shrink-0 ${className}`}>
      <rect width="48" height="48" rx="12" fill="#0E6B66" />
      <path d={RUBAN} stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="14" r="4.5" fill="#FFFFFF" />
      <circle cx="36" cy="34" r="5.5" fill="#F0A94A" stroke="#0E6B66" strokeWidth="1.5" />
    </svg>
  );
}

/** Chargement : le point parcourt le ruban. Sans animation, le ruban reste affiché avec son texte. */
export function RelaisLoader({ label = "Chargement…", className = "" }: { label?: string; className?: string }) {
  return (
    <p role="status" className={`flex min-h-16 items-center gap-3 text-muted ${className}`}>
      <svg aria-hidden="true" focusable="false" width="44" height="44" viewBox="0 0 48 48" fill="none" className="relais-ruban-boucle shrink-0">
        <path d={RUBAN} stroke="var(--border)" strokeWidth="6" strokeLinecap="round" />
        <path d={RUBAN} pathLength="1" className="relais-ruban-trace" stroke="var(--brand)" strokeWidth="3.5" strokeLinecap="round" />
        <circle r="5" className="relais-ruban-point" fill="var(--accent)" />
      </svg>
      <span>{label}</span>
    </p>
  );
}
