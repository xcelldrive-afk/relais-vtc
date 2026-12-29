"use client";

import {useId,useRef,useState} from "react";
import {filterWorkspaceTools,type ToolGroup} from "@/lib/pilot-workspace-tools";
import {Icon,IconBadge,workspaceGroupIcon} from "./icons";
import {group,Row} from "./ui";

export function WorkspaceTools({groups}:{groups:readonly ToolGroup[]}) {
  const [query,setQuery]=useState("");
  const inputRef=useRef<HTMLInputElement>(null);
  const inputId=useId();
  const filtered=filterWorkspaceTools(groups,query);
  const count=filtered.reduce((sum,g)=>sum+g.links.length,0);
  const clear=()=>{setQuery("");inputRef.current?.focus();};
  return (
    <section aria-label="Outils de mon espace" className="grid min-w-0 gap-5">
      <div className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
        <label htmlFor={inputId} className="font-display text-lg font-medium">Retrouver un outil</label>
        <div className="relative min-w-0">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-muted"/>
          <input ref={inputRef} id={inputId} value={query} onChange={(event)=>setQuery(event.target.value)} type="search" maxLength={80}
            placeholder="Ex. devis, flotte, tarifs" className="min-h-12 w-full rounded-xl border border-line bg-surface py-2 pl-11 pr-4 text-base focus:border-brand"/>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" aria-atomic="true" className="text-sm text-muted">{count} outil{count!==1?"s":""}{query.trim()?" trouvé"+(count!==1?"s":""):" disponible"+(count!==1?"s":"")}</p>
          {query && <button type="button" onClick={clear} className="relais-action min-h-11 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-sunken">Effacer le filtre</button>}
        </div>
      </div>
      {count===0 ? <div className="rounded-2xl bg-brand-soft p-5 text-ink">
        <p className="font-medium">Aucun outil correspondant.</p>
        <p className="mt-1 text-sm">Essaie un autre mot ou efface le filtre pour retrouver tous tes outils.</p>
      </div> : <div className="grid min-w-0 grid-cols-1 items-start gap-x-6 gap-y-7 md:grid-cols-2">
        {filtered.map((g)=>(
          <nav key={g.label} aria-label={g.label} className="grid min-w-0 gap-2">
            <h2 className="flex min-w-0 items-center gap-3 font-display text-lg font-medium"><IconBadge name={workspaceGroupIcon(g.label)} size="sm"/><span className="min-w-0 break-words">{g.label}</span></h2>
            <ul className={group}>{g.links.map((link)=><li key={link.href}><Row href={link.href} prefetch={false}>{link.label}</Row></li>)}</ul>
          </nav>
        ))}
      </div>}
    </section>
  );
}
