import { describe, expect, it } from "vitest";
import { ADMIN_LINKS, DRIVER_LINKS, workspaceLinkActive } from "./workspace-navigation";

describe("navigation web des espaces", () => {
  it("garde les raccourcis chauffeur et admin séparés", () => {
    expect(DRIVER_LINKS.map((l) => l.href)).toEqual(["/espace", "/espace/courses", "/espace/agenda"]);
    expect(ADMIN_LINKS.map((l) => l.href)).toEqual(["/admin", "/admin/courses", "/admin/reservations", "/admin/chauffeurs", "/admin/assistance", "/admin/avis", "/admin/retours"]);
  });
  it.each([
    ["/admin", "/admin", true],
    ["/admin/chauffeurs/123", "/admin", false],
    ["/admin/chauffeurs/123", "/admin/chauffeurs", true],
    ["/espace/courses/123", "/espace/courses", true],
    ["/espace/courses-archives", "/espace/courses", false],
  ])("fait correspondre %s à %s : %s", (path, link, active) => {
    expect(workspaceLinkActive(path, link)).toBe(active);
  });
});
