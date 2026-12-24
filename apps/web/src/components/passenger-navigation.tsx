"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";

const tabs=[{href:"/passager",label:"Accueil",icon:"home"},{href:"/reserver",label:"Réserver",icon:"route"},{href:"/passager/courses",label:"Mes trajets",icon:"clock"}] as const;
export function PassengerNavigation(){
 const path=usePathname()??"";
 return <nav aria-label="Navigation passager" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-raised/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md print:hidden sm:static sm:mx-auto sm:mt-6 sm:max-w-xl sm:rounded-2xl sm:border sm:p-2">
  <div className="mx-auto grid max-w-xl grid-cols-3 gap-1">
    {tabs.map(t=>{const active=t.href==="/passager"?path==="/passager":path===t.href||path.startsWith(t.href+"/");return <Link key={t.href} href={t.href} aria-current={active?"page":undefined} className={`relais-action grid min-h-14 min-w-0 place-items-center content-center gap-1 rounded-xl px-1 text-center text-xs ${active?"bg-brand-soft font-bold text-brand":"font-medium text-muted hover:bg-sunken"}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">{t.icon==="home"?<><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 21v-7h6v7"/></>:t.icon==="route"?<><circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6 7v3a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v1"/></>:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>}</svg>
      <span>{t.label}</span>
    </Link>;})}
  </div>
 </nav>;
}
