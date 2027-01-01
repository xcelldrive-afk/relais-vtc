import { describe, expect, it } from "vitest";
import { DRIVER_TOOL_GROUPS, ADMIN_TOOL_GROUPS, adminToolGroups, currentTool } from "./pilot-workspace-tools";

describe("navigation des outils pilote", () => {
  it.each([
    ["/espace/propositions/partages", "/espace/propositions/partages"],
    ["/espace/propositions/comparaison", "/espace/propositions"],
    ["/espace/profil/vehicules/echeances", "/espace/profil/vehicules/echeances"],
    ["/espace/profil/flotte/abc/tableau", "/espace/profil/flotte"],
    ["/espace/chiffres", "/espace/chiffres"],
    ["/espace/courses/devis", "/espace/courses/devis"],
  ])("trouve le raccourci chauffeur le plus précis pour %s", (path, href) => {
    expect(currentTool(path, DRIVER_TOOL_GROUPS)?.href).toBe(href);
  });
  it.each([
    ["/admin/dispatch/vigilance", "/admin/dispatch/vigilance"],
    ["/admin/dispatch/suivi", "/admin/dispatch/suivi"],
    ["/admin/dispatch", "/admin/dispatch"],
    ["/admin/assistance/suivi", "/admin/assistance/suivi"],
    ["/admin/paiements", "/admin/paiements"],
  ])("trouve le raccourci administrateur le plus précis pour %s", (path, href) => {
    expect(currentTool(path, ADMIN_TOOL_GROUPS)?.href).toBe(href);
  });
  it("affiche le répertoire professionnel seulement dans le menu pilote",()=>{expect(currentTool("/admin/reseau",adminToolGroups(true))?.label).toBe("Répertoire professionnel");expect(currentTool("/admin/reseau",adminToolGroups(false))).toBeUndefined();});
  it("ignore les autres espaces et les chemins ressemblants", () => {
    expect(currentTool(null, DRIVER_TOOL_GROUPS)).toBeUndefined();
    expect(currentTool("/espace/chiffres-archives", DRIVER_TOOL_GROUPS)).toBeUndefined();
    expect(currentTool("/espace", DRIVER_TOOL_GROUPS)).toBeUndefined();
    expect(currentTool("/admin/paiements", DRIVER_TOOL_GROUPS)).toBeUndefined();
    expect(currentTool("/espace/chiffres", ADMIN_TOOL_GROUPS)).toBeUndefined();
  });
  it("ne contient que des liens distincts, internes à leur espace", () => {
    for (const [prefix, groups] of [["/espace/", DRIVER_TOOL_GROUPS], ["/admin/", ADMIN_TOOL_GROUPS]] as const) {
      const links = groups.flatMap(group => group.links.map(link => link.href));
      expect(links.every(link => link.startsWith(prefix))).toBe(true);
      expect(new Set(links).size).toBe(links.length);
    }
  });
});
