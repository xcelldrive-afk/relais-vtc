/** Répartition d'une course en ruban : les parts viennent du calcul de prix, rien n'est recalculé ici. */
export function SplitBar({ driver, sharer, fees }: { driver: number; sharer: number; fees: number }) {
  return (
    <div aria-hidden="true" className="flex h-3.5 gap-1 overflow-hidden rounded-full">
      <span className="relais-partage-bar bg-brand" style={{ flexGrow: driver, flexBasis: 0 }} />
      <span className="relais-partage-bar bg-accent" style={{ flexGrow: sharer, flexBasis: 0 }} />
      <span className="relais-partage-bar bg-muted" style={{ flexGrow: fees, flexBasis: 0 }} />
    </div>
  );
}
