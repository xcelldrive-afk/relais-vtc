"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {workspaceLinkActive} from "@/lib/workspace-navigation";

const links=[
 {href:"/espace",label:"Accueil",path:"M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"},
 {href:"/espace/courses",label:"Courses",path:"M5 8l2-4h10l2 4M3 10l2-2h14l2 2v8H3zM6 18v2m12-2v2M6 13h2m8 0h2"},
 {href:"/espace/agenda",label:"Agenda",path:"M7 3v4m10-4v4M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2 8h2m4 0h2m-8 4h2"},
 {href:"/espace/clients",label:"Clients",path:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m14-13a3 3 0 0 1 0 6m6 7v-2a4 4 0 0 0-3-3.9M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"},
 {href:"/espace/profil",label:"Profil",path:"M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2m8-11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"},
] as const;

/** Navigation pilote dédiée : aucune modification des destinations ou droits des autres espaces. */
export function PilotDriverNav(){
 const path=usePathname();
 return <nav aria-label="Navigation chauffeur" className="fixed inset-x-0 bottom-0 z-40 grid min-w-0 grid-cols-5 gap-1 border-t border-line bg-raised px-2 pt-1.5 pb-[max(.375rem,env(safe-area-inset-bottom))] sm:static sm:gap-2 sm:rounded-2xl sm:border sm:p-1.5">
  {links.map(link=>{
   const active=workspaceLinkActive(path,link.href);
   return <Link key={link.href} href={link.href} aria-current={active?(path===link.href?"page":"location"):undefined}
    className={`relais-cockpit-nav grid min-h-14 min-w-0 content-center justify-items-center gap-1 rounded-xl px-1 py-1.5 text-center text-[11px] font-semibold sm:min-h-12 sm:grid-flow-col sm:items-center sm:justify-center sm:gap-2 sm:px-2 sm:text-sm ${active?"bg-brand-soft text-brand":"text-muted hover:bg-sunken hover:text-ink"}`}>
    <svg aria-hidden="true" focusable="false" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={link.path}/></svg>
    <span>{link.label}</span>
   </Link>;
  })}
 </nav>;
}
