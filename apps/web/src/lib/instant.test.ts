import { beforeEach, expect, it, vi } from "vitest";

const owner = vi.fn(), directory = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
vi.mock("@/lib/directory", async (orig) => ({ ...(await orig<typeof import("@/lib/directory")>()), getDirectory: () => directory() }));
const { departmentOfLabel, instantAllowed, instantDrivers, isNear } = await import("./instant");

const nantes = { label: "Gare de Nantes", lon: -1.5418, lat: 47.2173 }, marseille = { label: "1 rue de Rome 13001 Marseille", lon: 5.38, lat: 43.29 };
const me = { slug: "a", city: "Nantes" }, ride = { pickup: nantes, dropoff: { lon: -1.6, lat: 47.15 }, pickupAt: new Date("2027-01-10T10:00:00Z"), passengers: 2, luggage: 1 };
beforeEach(() => { owner.mockReset(); directory.mockReset().mockResolvedValue([]); });

it("département lu dans le code postal, Corse comprise, jamais un numéro de rue", () => {
  expect(departmentOfLabel("12 rue de la Paix 44000 Nantes")).toBe("44");
  expect(departmentOfLabel("Port 20000 Ajaccio")).toBe("2A");
  expect(departmentOfLabel("Port 20200 Bastia")).toBe("2B");
  expect(departmentOfLabel("Gare de Nantes")).toBeNull();
  expect(departmentOfLabel("Zone 440001 Nantes")).toBeNull();
});
it("près : même département, ou à moins de 40 km d'un lieu connu", () => {
  expect(isNear(nantes, new Set(["44"]))).toBe(true);
  expect(isNear({ label: "Mairie 85600 Montaigu", lon: -1.31, lat: 46.98 }, new Set(["44"]))).toBe(true);
  expect(isNear(marseille, new Set(["44"]))).toBe(false);
  expect(isNear(nantes, new Set())).toBe(false);
});
it("un départ loin de chez lui n'est jamais confirmé tout seul, et la base n'est pas interrogée", async () => {
  expect(await instantDrivers([me], { ...ride, pickup: marseille }, { durationS: 900, source: "ign" })).toEqual(new Set());
  expect(owner).not.toHaveBeenCalled();
  expect(await instantAllowed(me, marseille, "ign")).toBe(false);
});
it("les villes choisies dans l'annuaire comptent", async () => {
  directory.mockResolvedValue([{ slug: "a", city: "Nantes", department: "44", cities: ["marseille"] }]);
  expect(await instantAllowed(me, marseille, "google")).toBe(true);
});
it("trajet seulement estimé, panne ou base sans la migration : rien n'est promis", async () => {
  expect(await instantDrivers([me], ride, { durationS: 900, source: "estimation" })).toEqual(new Set());
  expect(await instantAllowed(me, nantes, "estimation")).toBe(false);
  owner.mockRejectedValue(Object.assign(new Error(), { code: "42883" }));
  expect(await instantDrivers([me], ride, { durationS: 900, source: "ign" })).toEqual(new Set());
});
it("libre selon la base : confirmé", async () => {
  owner.mockResolvedValue([{ slug: "a" }, { slug: "inconnu" }]);
  expect(await instantDrivers([me], ride, { durationS: 900.4, source: "ign" })).toEqual(new Set(["a"]));
});
