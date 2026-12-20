import { describe, expect, it } from "vitest";
import { rideNavigation } from "./navigation";

const ride = {
  status: "en_route",
  assignedToMe: true,
  pickupAddress: "  Gare de Nantes & accès Sud  ",
  dropoffAddress: "Aéroport Nantes Atlantique, Bouguenais",
};

describe("guidage du chauffeur affecté", () => {
  it.each(["confirmed", "accepted", "en_route", "arrived"])("ouvre la prise en charge à l’étape %s", (status) => {
    const link = rideNavigation({ ...ride, status });
    expect(link?.label).toBe("GPS vers la prise en charge");
    const url = new URL(link!.href);
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: "1",
      destination: "Gare de Nantes & accès Sud",
      travelmode: "driving",
      dir_action: "navigate",
    });
  });

  it("n’envoie que l’adresse de dépose quand le client est à bord", () => {
    const link = rideNavigation({ ...ride, status: "on_board" });
    expect(link?.label).toBe("GPS vers la destination");
    expect(new URL(link!.href).searchParams.get("destination")).toBe(ride.dropoffAddress);
    expect(link!.href).not.toContain("Gare");
  });

  it("ne propose aucun lien au propriétaire non affecté", () => {
    expect(rideNavigation({ ...ride, assignedToMe: false })).toBeNull();
  });

  it.each(["draft", "quoted", "completed", "no_show", "cancelled", "unknown"])("n’a pas de guidage au statut %s", (status) => {
    expect(rideNavigation({ ...ride, status })).toBeNull();
  });

  it("ne part pas vers l’ancienne adresse si l’adresse de dépose manque", () => {
    expect(rideNavigation({ ...ride, status: "on_board", dropoffAddress: "  " })).toBeNull();
  });

  it("n’affiche pas de lien qui dépasse la limite Maps après encodage", () => {
    expect(rideNavigation({ ...ride, pickupAddress: "é".repeat(400) })).toBeNull();
  });
});
