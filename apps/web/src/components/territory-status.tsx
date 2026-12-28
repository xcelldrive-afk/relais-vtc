/** Desservi, attribué par Relais VTC, ou en cours d'ouverture. Le nombre vient de l'annuaire : jamais une promesse. */
export function TerritoryStatus({ drivers, orders = false }: { drivers: number; /** Relais VTC confirme les courses au départ d'ici et attribue le chauffeur. */ orders?: boolean }) {
  const open = drivers > 0 || orders, s = drivers > 1 ? "s" : "";
  return <p className="text-balance text-[0.9375rem] font-medium"><span aria-hidden="true" className={`mr-2.5 inline-block size-2.5 rounded-full ${open ? "bg-brand" : "border-2 border-field"}`} />{drivers > 0 ? `${drivers} chauffeur${s} réservable${s} aujourd’hui` : orders ? "Réservation ouverte : Relais VTC vous attribue un chauffeur" : "Ouverture en cours : aucun chauffeur réservable pour le moment"}</p>;
}
