/** Desservi, ou en cours d'ouverture. Le nombre vient de l'annuaire : jamais une promesse. */
export function TerritoryStatus({ drivers }: { drivers: number }) {
  const open = drivers > 0, s = drivers > 1 ? "s" : "";
  return <p className="text-balance text-[0.9375rem] font-medium"><span aria-hidden="true" className={`mr-2.5 inline-block size-2.5 rounded-full ${open ? "bg-brand" : "border-2 border-field"}`} />{open ? `${drivers} chauffeur${s} réservable${s} aujourd’hui` : "Ouverture en cours : aucun chauffeur réservable pour le moment"}</p>;
}
