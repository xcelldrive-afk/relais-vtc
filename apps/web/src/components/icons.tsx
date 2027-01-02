/** Pictogrammes Relais : grille 24 × 24, contours arrondis, silhouettes lisibles.
 * Chaque glyphe est décoratif : le texte visible ou le nom du contrôle porte le sens.
 */
const PATHS = {
  home: "M3 10.5 10.7 4.1a2 2 0 0 1 2.6 0L21 10.5M5 9v9.2A1.8 1.8 0 0 0 6.8 20H10v-5.8h4V20h3.2a1.8 1.8 0 0 0 1.8-1.8V9",
  rides: "M5.2 10.2 6.7 6.5A2.2 2.2 0 0 1 8.7 5h6.6a2.2 2.2 0 0 1 2 1.5l1.5 3.7M4 13a2.8 2.8 0 0 1 2.8-2.8h10.4A2.8 2.8 0 0 1 20 13v4H4zM6 17v2m12-2v2M7.2 14h2.1m5.4 0h2.1",
  calendar: "M4 9h16M8 3.5v3m8-3v3M6 5.2h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.2a2 2 0 0 1 2-2zM8 13h2m4 0h2m-8 3.5h2",
  clients: "M3.3 20v-1.5A3.5 3.5 0 0 1 6.8 15h4.4a3.5 3.5 0 0 1 3.5 3.5V20M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20.7 20v-1.5a3.5 3.5 0 0 0-3.1-3.5M15.9 5a3.4 3.4 0 0 1 0 6.3",
  menu: "M4.2 4.2h6.2v6.2H4.2zM13.6 4.2h6.2v6.2h-6.2zM4.2 13.6h6.2v6.2H4.2zM13.6 13.6h6.2v6.2h-6.2z",
  user: "M19.5 20v-1.7a4 4 0 0 0-4-4h-7a4 4 0 0 0-4 4V20M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  route: "M5.5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm13 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5.5 8v1a3 3 0 0 0 3 3h7a3 3 0 0 1 3 3v1",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3.5 2.1",
  pin: "M19 10.2c0 4.7-7 10.5-7 10.5S5 14.9 5 10.2a7 7 0 1 1 14 0zM12 12.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  plane: "M12 2.8c1 0 1.8.8 1.8 1.8v5.2l6.9 4.4v2.2l-6.9-2.3v4.1l2.4 1.8v1.1L12 20l-4.2 1.1V20l2.4-1.8v-4.1l-6.9 2.3v-2.2l6.9-4.4V4.6c0-1 .8-1.8 1.8-1.8z",
  train: "M8.2 3.5h7.6A3.2 3.2 0 0 1 19 6.7v8.1a3.2 3.2 0 0 1-3.2 3.2H8.2A3.2 3.2 0 0 1 5 14.8V6.7a3.2 3.2 0 0 1 3.2-3.2zM5 11h14M8 21l2-3m6 3-2-3M8 14.3h1m6 0h1",
  plus: "M12 5v14M5 12h14",
  paste: "M9 5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 6.5V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2zM9 12h6m-6 3.5h4",
  back: "M14.5 6 8.5 12l6 6",
  search: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 4.5 4.5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  mic: "M12 15a3 3 0 0 0 3-3V6.5a3 3 0 1 0-6 0V12a3 3 0 0 0 3 3zM6 11.5a6 6 0 0 0 12 0M12 17.5V21m-3 0h6",
  locate: "M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM12 2.5v3m0 13v3M2.5 12h3m13 0h3",
  hotel: "M3.5 20h17M6 20V5.8A1.8 1.8 0 0 1 7.8 4h8.4A1.8 1.8 0 0 1 18 5.8V20M9 8h1.7m2.6 0H15M9 11.5h1.7m2.6 0H15M10 20v-5h4v5",
  luggage: "M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6M6.5 6h11A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8A2.5 2.5 0 0 1 6.5 6zM8 19v2m8-2v2M9 10v5m6-5v5",
  network: "M7 8.2 10 5.8m4 0 3 2.4M6.7 15.8l3.3 2.3m4 0 3.3-2.3M12 7.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM5 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM19 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM12 22.2a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4z",
  wallet: "M19 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2M4.5 7.5H18a2 2 0 0 1 2 2V11m0 0h1v5h-5a2.5 2.5 0 0 1 0-5zM16.4 13.5h.2",
  chart: "M4 4v15a1 1 0 0 0 1 1h15M8 16v-4m4 4V9m4 7V6m4 10V4",
  shield: "M12 3 20 6v5.5c0 4.3-3.3 7.7-8 9.5-4.7-1.8-8-5.2-8-9.5V6zM8.4 12.2l2.5 2.6 4.8-5",
  document: "M6 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5H7.5A1.5 1.5 0 0 1 6 19zM14 3.5v4H18M9 11h6m-6 3.5h6M9 18h3",
  inbox: "M3.5 13 6.2 5h11.6l2.7 8v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 13h5.2a3.3 3.3 0 0 0 6.6 0h5.2",
  settings: "M5 5h14M5 12h14M5 19h14M9 3.5v3M15 10.5v3M10 17.5v3",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM16.5 7.5l-3 6-6 3 3-6z",
  swap: "M8 3.5v16m-4-4 4 4 4-4M16 20.5v-16m-4 4 4-4 4 4",
  chat: "M20 11.5a7.5 7.5 0 0 1-7.5 7.5H8l-4 2 1.3-4.5A7.5 7.5 0 1 1 20 11.5zM8 11.5h1m2.5 0h1m2.5 0h1",
  bell: "M5 17h14l-2-3V9.5a5 5 0 0 0-10 0V14zM10 20.5h4",
  briefcase: "M8 6V4.8A1.8 1.8 0 0 1 9.8 3h4.4A1.8 1.8 0 0 1 16 4.8V6M5 6h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM3 12h18m-11 0v2h4v-2",
} as const;
export type IconName = keyof typeof PATHS;

/** Les accents ne portent aucune information : la silhouette reste complète en monochrome. */
const ACCENTS: Partial<Record<IconName,string>> = {
  plane: "M12 5.8v1.4", train:"M10 6.6h4", rides:"M10.2 14h3.6",
  hotel:"M10.2 6.1h3.6", route:"M5.5 5.5h.01m12.99 13h.01",
  luggage:"M10.5 8.2h3", network:"M12 11.2v1.6M11.2 12h1.6",
  wallet:"M16.4 13.5h.2", chart:"M19.9 4v1.8", shield:"M10.9 14.8l4.8-5",
  document:"M9 11h6", compass:"M13.5 13.5l-6 3", clients:"M9 7.9h.01",
};
export function Icon({name,className="size-5"}:{name:IconName;className?:string}) {
  const accent=ACCENTS[name];
  return <svg aria-hidden="true" focusable="false" data-icon={name} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
    <path d={PATHS[name]}/>
    {accent && <path d={accent} stroke="var(--pictogram-accent, currentColor)"/>}
  </svg>;
}

/** Porte d’entrée métier, toujours accompagnée d'un intitulé. */
export function IconBadge({name,tone="light",size="md"}:{name:IconName;tone?:"light"|"deep";size?:"sm"|"md"}) {
  return <span aria-hidden="true" data-tone={tone} className={`relais-pictogram grid shrink-0 place-items-center border ${size==="sm"?"size-10 rounded-xl":"size-12 rounded-2xl"} ${tone==="deep"?"border-white/20 bg-white/10 text-mint":"border-brand/15 bg-brand-soft text-brand"}`}>
    <Icon name={name} className={size==="sm"?"size-6":"size-7"}/>
  </span>;
}

/** Repère d'onglet : la pastille complète le texte et aria-current du lien. */
export function NavigationIcon({name,active}:{name:IconName;active:boolean}) {
  return <span aria-hidden="true" data-active={active||undefined} className={`relais-nav-icon grid h-8 w-11 shrink-0 place-items-center rounded-full ${active?"bg-brand-soft text-brand":"text-current"}`}>
    <Icon name={name} className="size-[1.375rem]"/>
  </span>;
}

/** Repère discret d'une ligne qui ouvre une page. */
export function Chevron({className=""}:{className?:string}) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={`size-4 shrink-0 opacity-60 ${className}`}><path d="m9 6 6 6-6 6"/></svg>;
}

/** Un signe par famille d’outils ; pas de changement de routes ni de droits. */
const GROUP_ICONS: Record<string,IconName> = {
  "Courses et réseau":"network", "Activité et facturation":"wallet", "Véhicules et équipes":"rides",
  "Relation client":"clients", "Mon compte":"settings", "Coordination":"compass", "Comptes et contrôles":"shield",
};
export const workspaceGroupIcon=(label:string):IconName=>GROUP_ICONS[label]??"menu";
