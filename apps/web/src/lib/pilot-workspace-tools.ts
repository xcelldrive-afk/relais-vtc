import { workspaceLinkActive, type WorkspaceLink } from "./workspace-navigation";

export type ToolGroup = { label: string; links: readonly WorkspaceLink[] };

/** Les raccourcis ne remplacent ni les règles d'accès ni les contrôles de chaque page. */
export const DRIVER_TOOL_GROUPS: readonly ToolGroup[] = [
  { label: "Courses et réseau", links: [
    { href: "/espace/courses/nouvelle", label: "Nouvelle course" },
    { href: "/espace/courses/plateforme", label: "Importer une course" },
    { href: "/espace/courses/devis", label: "Suivi de mes devis" },
    { href: "/espace/propositions", label: "Offres du réseau" },
    { href: "/espace/propositions/partages", label: "Mes partages" },
    { href: "/espace/agenda/disponibilites", label: "Mes disponibilités" },
  ] },
  { label: "Activité et facturation", links: [
    { href: "/espace/chiffres", label: "Mes chiffres" },
    { href: "/espace/tarifs", label: "Mes tarifs" },
    { href: "/espace/facturation", label: "Ma facturation" },
    { href: "/espace/documents", label: "Mes documents" },
    { href: "/espace/pieces", label: "Mes pièces" },
  ] },
  { label: "Véhicules et équipes", links: [
    { href: "/espace/profil/vehicules", label: "Mes véhicules" },
    { href: "/espace/profil/vehicules/echeances", label: "Échéances véhicules" },
    { href: "/espace/profil/flotte", label: "Mes flottes" },
    { href: "/espace/profil/flotte/suivi", label: "Suivi des flottes" },
  ] },
  { label: "Relation client", links: [
    { href: "/espace/messages", label: "Mes messages" },
    { href: "/espace/partenaires", label: "Mes partenaires" },
    { href: "/espace/prospects", label: "Prospects et relances" },
    { href: "/espace/carte", label: "Cartes et QR code" },
    { href: "/espace/publications", label: "Mes publications" },
    { href: "/espace/avis", label: "Mes avis" },
  ] },
];

export const ADMIN_TOOL_GROUPS: readonly ToolGroup[] = [
  { label: "Coordination", links: [
    { href: "/admin/dispatch/suivi", label: "Suivi du dispatch" },
    { href: "/admin/dispatch/vigilance", label: "Vigilance dispatch" },
    { href: "/admin/dispatch/agenda", label: "Agenda du réseau" },
    { href: "/admin/dispatch", label: "Simulation dispatch" },
    { href: "/admin/assistance/suivi", label: "Suivi assistance" },
  ] },
  { label: "Comptes et contrôles", links: [
    { href: "/admin/entreprises", label: "Comptes entreprises" },
    { href: "/admin/demandes-entreprises", label: "Demandes entreprises" },
    { href: "/admin/paiements", label: "Règlements de test" },
    { href: "/admin/pilote", label: "Préparation du pilote" },
  ] },
];

/** Une seule destination active par navigation, le chemin le plus spécifique. */
export function currentTool(path: string | null, groups: readonly ToolGroup[]): WorkspaceLink | undefined {
  if (!path) return undefined;
  let closest: WorkspaceLink | undefined;
  for (const { links } of groups) {
    for (const link of links) {
      if (workspaceLinkActive(path, link.href) && (!closest || link.href.length > closest.href.length)) {
        closest = link;
      }
    }
  }
  return closest;
}
