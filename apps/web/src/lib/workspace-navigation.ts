export type WorkspaceLink = { href: string; label: string };
export const DRIVER_LINKS: readonly WorkspaceLink[] = [
  { href: "/espace", label: "Aujourd’hui" },
  { href: "/espace/courses", label: "Courses" },
  { href: "/espace/agenda", label: "Agenda" },
];
export const ADMIN_LINKS: readonly WorkspaceLink[] = [
  { href: "/admin", label: "Vue d’ensemble" },
  { href: "/admin/courses", label: "Courses XCELL" },
  { href: "/admin/reservations", label: "Réservations web" },
  { href: "/admin/chauffeurs", label: "Chauffeurs" },
  { href: "/admin/assistance", label: "Assistance" },
  { href: "/admin/avis", label: "Avis" },
  { href: "/admin/retours", label: "Retours" },
];

export function workspaceLinkActive(path: string, href: string): boolean {
  if (path === href) return true;
  return href !== "/espace" && href !== "/admin" && path.startsWith(`${href}/`);
}
