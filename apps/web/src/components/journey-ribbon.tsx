import type {CSSProperties} from "react";
import {IconBadge,type IconName} from "./icons";
import {OnView} from "./on-view";

export type JourneyEndpoint="airport"|"station"|"hotel"|"address";
export type JourneyLanguage="fr"|"en"|"es";
export type JourneyScene={from:JourneyEndpoint;to:JourneyEndpoint;lang?:JourneyLanguage};
const icons:Record<JourneyEndpoint,IconName>={airport:"plane",station:"train",hotel:"hotel",address:"pin"};
const copy={
 fr:{heading:"Votre trajet, simplement",airport:"Aéroport",station:"Gare",hotel:"Hôtel",address:"Adresse",ride:"Chauffeur VTC"},
 en:{heading:"Your transfer, made simple",airport:"Airport",station:"Train station",hotel:"Hotel",address:"Address",ride:"Private driver"},
 es:{heading:"Tu traslado, sin complicaciones",airport:"Aeropuerto",station:"Estación",hotel:"Hotel",address:"Dirección",ride:"Conductor privado"},
} as const;

/** Un lieu est illustré par son type réel, jamais par un véhicule déjà attribué. */
export function journeyEndpoint(slug:string):JourneyEndpoint{
 return slug.startsWith("aeroport")?"airport":slug.startsWith("gare")?"station":"address";
}

/** Illustration éditoriale, pas une carte ni un suivi en temps réel.
 * Le panneau reste complet, sans JS et lorsque le mouvement est réduit.
 */
export function JourneyRibbon({from,to,lang="fr"}:JourneyScene){
 const text=copy[lang];
 const points=[{icon:icons[from],label:text[from]},{icon:"rides" as const,label:text.ride},{icon:icons[to],label:text[to]}];
 return <OnView className="w-full min-w-0">
   <figure aria-hidden="true" data-journey={`${from}-${to}`} className="relais-journey relative isolate overflow-hidden rounded-[1.65rem] bg-deep px-4 py-5 text-surface sm:px-7 sm:py-7">
     <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 -z-10 size-full text-mist opacity-15" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" fill="none">
       <path d="M-20 26c74 0 82 44 154 44s85-40 161-40 63 18 105 18M-20 140c66 0 95-55 163-55s82 41 158 41 72-36 106-36M72-10v180M180-10v180M288-10v180" stroke="currentColor" strokeWidth="1"/>
       <path d="M-10 115 108-10m109 180L375 19M-10 46l112 124M263-10l104 135" stroke="currentColor" strokeWidth=".7" strokeDasharray="3 7"/>
     </svg>
     <figcaption className="mb-5 text-left text-sm font-medium tracking-wide text-mist sm:text-base">{text.heading}</figcaption>
     <div className="relative min-w-0">
       <svg aria-hidden="true" focusable="false" viewBox="0 0 360 70" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-[3.5rem] w-full" fill="none">
         <path d="M60 26C91 26 113 40 136 40S158 26 180 26 203 40 224 40 269 26 300 26" stroke="#48726b" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
         <path className="relais-journey-trace" pathLength="1" d="M60 26C91 26 113 40 136 40S158 26 180 26 203 40 224 40 269 26 300 26" stroke="#c0ebd2" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
       </svg>
       <ol className="relative grid grid-cols-3 gap-1">
         {points.map((point,index)=><li key={index} style={{"--journey-i":index} as CSSProperties} className="relais-journey-node grid min-w-0 justify-items-center gap-2 text-center">
           <span className="grid size-14 place-items-center rounded-2xl bg-deep ring-1 ring-mist/35"><IconBadge name={point.icon} tone="deep"/></span>
           <span className="break-words text-xs font-medium leading-tight text-sand sm:text-sm">{point.label}</span>
         </li>)}
       </ol>
     </div>
   </figure>
 </OnView>;
}
