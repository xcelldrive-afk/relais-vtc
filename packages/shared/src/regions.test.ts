import { describe, expect, it } from "vitest";
import { TRANSPORT_HUBS } from "./hubs";
import { hubDepartment, hubsOfRegion, REGIONS, regionBySlug, regionOfDepartment } from "./regions";
import { DEPARTMENTS } from "./territories";

describe("régions", () => {
  it("treize régions qui couvrent chaque département une seule fois", () => {
    expect(REGIONS).toHaveLength(13);
    const all = REGIONS.flatMap((r) => r.departments);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(DEPARTMENTS.map((d) => d.code).sort());
    expect(regionOfDepartment("44")?.slug).toBe("pays-de-la-loire");
    expect(regionBySlug("inconnue")).toBeNull();
  });
  it("chaque gare et chaque aéroport appartient à une région, chaque région a un aéroport et une gare", () => {
    for (const h of TRANSPORT_HUBS) expect(regionOfDepartment(hubDepartment(h)), h.slug).not.toBeNull();
    for (const r of REGIONS) {
      const kinds = new Set(hubsOfRegion(r).map((h) => h.kind));
      expect([...kinds].sort(), r.slug).toEqual(["aeroport", "gare"]);
    }
  });
});
