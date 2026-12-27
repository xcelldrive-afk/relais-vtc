import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const owner = vi.fn(), user = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: (...a: unknown[]) => user(...a) }));
const { getLiveTrip, liveRoute, setRidePosition, thin, trackingVehiclePhoto } = await import("./live-ride");

const TOKEN = "a".repeat(24), ID = "22222222-2222-2222-2222-222222222222", S = "33333333-3333-3333-3333-333333333333";
const row = { status: "en_route", pickup_lat: 47.21, pickup_lon: -1.54, dropoff_lat: 47.15, dropoff_lon: -1.6, lat: 47.2, lon: -1.55, recorded_at: "2026-12-24T12:00:00Z", vehicle_photo: null };
const ign = { duration: 600.4, distance: 5000, geometry: { coordinates: [[-1.55, 47.2], [-1.54, 47.21]] } };
const fetchMock = vi.fn();
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock); fetchMock.mockResolvedValue({ ok: true, json: async () => ign }); });

it("refuse une position ou un identifiant invalide sans interroger la base", async () => {
  expect(await setRidePosition("d", ID, S, { lat: 95, lon: 0 })).toBe(false);
  expect(await setRidePosition("d", ID, S, null)).toBe(false);
  expect(await setRidePosition("d", "x", S, { lat: 47, lon: -1 })).toBe(false);
  expect(user).not.toHaveBeenCalled();
});
it("rend la réponse de la base : course terminée = refus", async () => {
  user.mockResolvedValue([[{ ok: false }]]);
  expect(await setRidePosition("d", ID, S, { lat: 47, lon: -1 })).toBe(false);
  user.mockResolvedValue([[{ ok: true }]]);
  expect(await setRidePosition("d", ID, S, { lat: 47, lon: -1 })).toBe(true);
});
it("jeton mal formé : rien n'est lu", async () => {
  expect(await getLiveTrip("../x")).toBeNull();
  expect(owner).not.toHaveBeenCalled();
});
it("en route : trajet restant de la voiture vers le client", async () => {
  owner.mockResolvedValue([row]);
  const t = await getLiveTrip(TOKEN);
  expect(t?.car).toEqual({ lat: 47.2, lon: -1.55 });
  expect(t?.route).toMatchObject({ durationS: 600, source: "ign" });
  expect(String(fetchMock.mock.calls[0]![0])).toContain("end=-1.54%2C47.21");
});
it("sur place : aucune durée annoncée", async () => {
  owner.mockResolvedValue([{ ...row, status: "arrived" }]);
  expect((await getLiveTrip(TOKEN))?.route).toBeNull();
});
it("course terminée : la position n'est jamais rendue, même si la base la donnait", async () => {
  owner.mockResolvedValue([{ ...row, status: "completed" }]);
  const t = await getLiveTrip(TOKEN);
  expect(t?.car).toBeNull();
  expect(t?.recordedAt).toBeNull();
});
it("IGN en panne : estimation signalée, sans tracé inventé", async () => {
  const r = await liveRoute({ lat: 47.2, lon: -1.55 }, { lat: 47.21, lon: -1.54 }, vi.fn().mockRejectedValue(new Error("panne")) as unknown as typeof fetch);
  expect(r).toMatchObject({ source: "estimation", line: [] });
});
it("tracé allégé en gardant le départ et l'arrivée", () => {
  const pts = Array.from({ length: 500 }, (_, i) => i);
  const t = thin(pts, 50);
  expect(t).toHaveLength(50); expect(t[0]).toBe(0); expect(t.at(-1)).toBe(499);
});
it("migration absente : pas de photo, pas d'erreur", async () => {
  owner.mockRejectedValue(Object.assign(new Error("x"), { code: "42883" }));
  expect(await trackingVehiclePhoto(TOKEN)).toBeNull();
});
