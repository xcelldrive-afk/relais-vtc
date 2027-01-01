import type { MainLink } from "@/components/workspace-shell";
import { workspaceLinkActive, type WorkspaceLink } from "./workspace-navigation";

export type ToolGroup = { label: string; links: readonly WorkspaceLink[] };

/** Onglets principaux ; tout le reste est rangé par sujet dans les groupes. */
export const DRIVER_MAIN: readonly MainLink[] = [
  { href: "/espace", label: "Accueil", icon: "home" },
  { href: "/espace/courses", label: "Courses", icon: "rides" },
  { href: "/espace/agenda", label: "Agenda", icon: "calendar" },
  { href: "/espace/clients", label: "Clients", icon: "clients" },
];
export const ADMIN_MAIN: readonly MainLink[] = [
  { href: "/admin", label: "Accueil", icon: "home" },
  { href: "/admin/reservations", label: "Demandes", icon: "rides" },
  { href: "/admin/chauffeurs", label: "Chauffeurs", icon: "clients" },
  { href: "/admin/assistance", label: "Assistance", icon: "route" },
];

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
    { href: "/espace/chiffres/depenses", label: "Mes dépenses" },
    { href: "/espace/tarifs", label: "Mes tarifs" },
    { href: "/espace/facturation", label: "Ma facturation" },
    { href: "/espace/documents", label: "Mes devis et factures" },
    { href: "/espace/documents/reglements", label: "Règlements de mes courses" },
    { href: "/espace/pieces", label: "Mes pièces" },
  ] },
  { label: "Véhicules et équipes", links: [
    { href: "/espace/profil/vehicules", label: "Mes véhicules" },
    { href: "/espace/profil/vehicules/echeances", label: "Échéances véhicules" },
    { href: "/espace/profil/flotte", label: "Mes flottes" },
    { href: "/espace/profil/flotte/suivi", label: "Suivi des flottes" },
  ] },
  { label: "Relation client", links: [
    { href: "/espace/profil/fiche", label: "Ma fiche publique" },
    { href: "/espace/messages", label: "Mes messages" },
    { href: "/espace/partenaires", label: "Mes partenaires" },
    { href: "/espace/prospects", label: "Prospects et relances" },
    { href: "/espace/carte", label: "Cartes et QR code" },
    { href: "/espace/publications", label: "Mes publications" },
    { href: "/espace/avis", label: "Mes avis" },
  ] },
  { label: "Mon compte", links: [
    { href: "/espace/profil", label: "Mon profil" },
    { href: "/espace/notifications", label: "Notifications" },
    { href: "/espace/retour", label: "Un problème, une idée" },
  ] },
];

export const ADMIN_TOOL_GROUPS: readonly ToolGroup[] = [
  { label: "Coordination", links: [
    { href: "/admin/courses", label: "Courses XCELL" },
    { href: "/admin/tarifs", label: "Tarifs de zone" },
    { href: "/admin/factures", label: "Factures : essai ou réel" },
    { href: "/admin/dispatch/suivi", label: "Suivi du dispatch" },
    { href: "/admin/dispatch/vigilance", label: "Vigilance dispatch" },
    { href: "/admin/dispatch", label: "Simulation dispatch" },
    { href: "/admin/assistance/suivi", label: "Suivi assistance" },
  ] },
  { label: "Comptes et contrôles", links: [
    { href: "/admin/acquisition", label: "Visites et demandes" },
    { href: "/admin/reseau", label: "Répertoire professionnel" },
    { href: "/admin/invitations", label: "Inviter des chauffeurs" },
    { href: "/admin/entreprises", label: "Comptes entreprises" },
    { href: "/admin/demandes-entreprises", label: "Demandes entreprises" },
    { href: "/admin/paiements", label: "Règlements de test" },
    { href: "/admin/problemes", label: "Problèmes de course" },
    { href: "/admin/avis", label: "Avis clients" },
    { href: "/admin/presentations", label: "Présentations à relire" },
    { href: "/admin/retours", label: "Retours des testeurs" },
    { href: "/admin/pilote", label: "Préparation du pilote" },
  ] },
];

const TEST_ONLY = new Set(["/admin/paiements", "/admin/pilote", "/admin/reseau"]);
/** Les écrans qui n'existent que dans l'environnement de test sortent du menu ailleurs. */
export const adminToolGroups = (pilot: boolean): readonly ToolGroup[] =>
  pilot ? ADMIN_TOOL_GROUPS : ADMIN_TOOL_GROUPS.map((g) => ({ ...g, links: g.links.filter((l) => !TEST_ONLY.has(l.href)) }));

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

/** Filtrage local du menu : préserve strictement le périmètre et l’ordre des outils transmis. */
const searchText = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr-FR").replace(/œ/g, "oe");

export function filterWorkspaceTools(groups: readonly ToolGroup[], query: string): readonly ToolGroup[] {
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return groups;
  return groups.flatMap((group) => {
    const category = searchText(group.label);
    const links = group.links.filter((link) => {
      const text = `${category} ${searchText(link.label)}`;
      return words.every((word) => text.includes(word));
    });
    return links.length ? [{ ...group, links }] : [];
  });
}
