/** Icônes en trait, une seule épaisseur. Décoratives : le texte voisin porte le sens. */
const PATHS = {
  home: "M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z",
  rides: "M5 17h14M4 17v-5l2-5.5A2 2 0 0 1 7.9 5h8.2A2 2 0 0 1 18 6.5l2 5.5V17M4 12h16M7 17v2m10-2v2M7.5 14.5h.01m8.99 0h.01",
  calendar: "M4 9h16M8 3v3m8-3v3M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  clients: "M15 19v-1a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 18v1M9.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm10.5 8v-1a3.5 3.5 0 0 0-2.5-3.35M15 5.2a3 3 0 0 1 0 5.6",
  menu: "M4 7h16M4 12h16M4 17h10",
  user: "M19 20v-1.5a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4V20m7-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  route: "M6 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 7v2a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v2",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2",
  pin: "M18.5 10c0 5-6.5 10.5-6.5 10.5S5.5 15 5.5 10a6.5 6.5 0 1 1 13 0zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z",
  plane: "m3.5 13 7.5 2 3 5.5 2-1-1-6.5 5-4c1.5-1.7 1.5-3.5 0-4.3-1-.7-2.7 0-3.7 1l-4.5 4.3-7-1z",
  train: "M8.5 3.5h7A3.5 3.5 0 0 1 19 7v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 14V7a3.5 3.5 0 0 1 3.5-3.5zM5 11h14M8 20.5l1.5-3m6.5 3-1.5-3M8.5 14.3h.01m6.99 0h.01",
  plus: "M12 5v14M5 12h14",
  paste: "M9 5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 6.5V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2zM9 12h6m-6 3.5h4",
  back: "M14.5 6 8.5 12l6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm5-2 4 4",
  check: "m5 12.5 4.5 4.5L19 7.5",
  mic: "M12 15a3 3 0 0 0 3-3V6.5a3 3 0 1 0-6 0V12a3 3 0 0 0 3 3zM6 11.5a6 6 0 0 0 12 0M12 17.5V21m-3 0h6",
  locate: "M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM12 2.5v3m0 13v3M2.5 12h3m13 0h3",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Repère discret d'une ligne qui ouvre une page. */
export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`size-4 shrink-0 opacity-60 ${className}`}>
      <path d="m9.5 6 6 6-6 6" />
    </svg>
  );
}
