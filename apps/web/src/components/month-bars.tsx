/**
 * Histogramme mensuel compact, dernier mois lisible sans survol.
 * Le tableau voisin expose les valeurs exactes de chaque mois sans arrêts clavier répétés.
 */
const monthShort = (m: string) => new Intl.DateTimeFormat("fr-FR", {month:"short",timeZone:"UTC"}).format(new Date(`${m}-15T12:00:00Z`)).replace(".", "");
const monthLong = (m: string) => new Intl.DateTimeFormat("fr-FR", {month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${m}-15T12:00:00Z`));

export function MonthBars({title,items}:{title:string;items:{month:string;value:number;label:string}[]}) {
  const latest=items[items.length-1];
  const max=Math.max(...items.map((i)=>i.value),1);
  return (
    <figure className="grid min-w-0 gap-4 rounded-2xl border border-line bg-raised p-4 sm:p-5">
      <figcaption className="font-display text-lg font-bold">{title}</figcaption>
      {!latest ? <p className="text-sm text-muted">Aucune donnée mensuelle.</p> : <>
        <div className="grid min-w-0 gap-1">
          <p className="text-sm text-muted">Dernier mois · {monthLong(latest.month)}</p>
          <p className="break-words font-display text-2xl font-medium tabular-nums">{latest.label}</p>
        </div>
        <div aria-hidden="true" className="grid min-w-0 gap-2">
          <div className="flex h-36 min-w-0 items-end gap-1 border-b border-hairline sm:h-44 sm:gap-2">
            {items.map((item,i)=>{
              const h=item.value<=0?0:Math.min(100,Math.max(2,Math.round(item.value/max*100)));
              return <div key={item.month} title={`${monthLong(item.month)} · ${item.label}`} className="relative flex h-full min-w-0 flex-1 items-end justify-center">
                <div className={`w-full max-w-8 rounded-t-md ${i===items.length-1?"bg-brand":"bg-brand/55"}`} style={{height:`${h}%`}} />
              </div>;
            })}
          </div>
          <div className="flex min-w-0 gap-1 text-center text-[10px] text-muted sm:gap-2 sm:text-[11px]">
            {items.map((item,i)=><span key={item.month} className="min-w-0 flex-1 first-letter:uppercase">
              <span className="hidden sm:inline">{monthShort(item.month)}</span>
              <span className="sm:hidden">{i%2===0||i===items.length-1?item.month.slice(5):""}</span>
            </span>)}
          </div>
        </div>
        <p className="text-xs text-muted">Le détail de chaque mois est disponible dans le tableau ci-dessous.</p>
      </>}
    </figure>
  );
}
