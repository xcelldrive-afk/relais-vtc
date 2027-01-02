import { beforeEach, expect, it, vi } from "vitest";

const owner = vi.fn(), compare = vi.fn(), estimate = vi.fn(), directory = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: vi.fn() }));
vi.mock("@/lib/directory", async (orig) => ({ ...(await orig<typeof import("@/lib/directory")>()), getDirectory: () => directory() }));
vi.mock("@/lib/public-booking", async (orig) => ({
  ...(await orig<typeof import("@/lib/public-booking")>()),
  comparePublicRide: (...a: unknown[]) => compare(...a), estimatePublicRide: (...a: unknown[]) => estimate(...a),
  getPublicDriver: async (slug: string) => (slug === "parti" ? null : { slug, vehicleCategory: "berline" }),
}));
const { listAlternatives, switchDriver } = await import("./unanswered");
const { PublicBookingError } = await import("@/lib/public-booking");

const token = "AbCdEfGhIjKlMnOpQrStUv_-";
const state = {
  waiting: true, answer_by: "2026-12-26T10:00:00Z", switchable: true, switchable_later: true, replaced_token: null, owner_slug: "a", pickup_label: "Gare de Nantes", pickup_lon: -1.54, pickup_lat: 47.21,
  dropoff_label: "Aéroport", dropoff_lon: -1.6, dropoff_lat: 47.15, pickup_at: "2026-12-27T08:00:00Z", passengers: 2, luggage: 1, options: { child_seat: 1 },
};
const d = (slug: string, city: string) => ({ slug, company: slug.toUpperCase(), city, vehicle: null, category: null, seats: 4, minimumCents: 2000, since: new Date(), photoKey: null, department: null, cities: [] });
const answer = (s: object, switched: object[] = []) => owner.mockImplementation(async (q: TemplateStringsArray) => (q.join("").includes("public_switch_driver") ? switched : [{ ...state, ...s }]));
beforeEach(() => { for (const m of [owner, compare, estimate, directory]) m.mockReset(); });

it("mêmes trajet, heure et options, chauffeurs du département seulement, du moins cher au plus cher", async () => {
  answer({}); directory.mockResolvedValue([d("a", "Nantes"), d("b", "Nantes"), d("c", "Saint-Nazaire"), d("absent", "Nantes"), d("loin", "Paris")]);
  compare.mockResolvedValue({ prices: { b: { cents: 5000 }, c: { cents: 4000 }, absent: { unavailable: true } } });
  expect((await listAlternatives(token)).map((x) => [x.slug, x.cents])).toEqual([["c", 4000], ["b", 5000]]);
  expect(compare).toHaveBeenCalledWith(["b", "c", "absent"], expect.objectContaining({ pickupAt: "2026-12-27T09:00", passengers: 2, options: { child_seat: 1 } }));
});
it("avant l'heure, ou client rattaché : aucun autre chauffeur, aucun calcul", async () => {
  answer({ switchable: false });
  await expect(listAlternatives(token)).rejects.toMatchObject({ reason: "too_late" });
  await expect(switchDriver(token, "b", 5000)).rejects.toMatchObject({ reason: "too_late" });
  expect(compare).not.toHaveBeenCalled(); expect(estimate).not.toHaveBeenCalled();
});
it("prix différent de celui affiché : rien n'est envoyé, le nouveau prix est rendu", async () => {
  answer({}); estimate.mockResolvedValue({ totalCents: 5200, lines: [], distanceM: 1, durationS: 1, routeSource: "google" });
  await expect(switchDriver(token, "b", 5000)).rejects.toMatchObject({ reason: "price", cents: 5200 });
  expect(owner).toHaveBeenCalledTimes(1);
});
it("changement : la base ne reçoit que le chauffeur et son prix, jamais les coordonnées du client", async () => {
  answer({}, [{ tracking_token: "nouveau" }]); estimate.mockResolvedValue({ totalCents: 5000, lines: [], distanceM: 9, durationS: 8, routeSource: "google" });
  expect(await switchDriver(token, "b", 5000)).toBe("nouveau");
  const sent = JSON.parse(owner.mock.calls.at(-1)![2] as string);
  expect(Object.keys(sent).sort()).toEqual(["breakdown", "distanceM", "durationS", "instantOk", "slug", "totalCents", "vehicleCategory"]);
});
it("déjà changé : même nouvelle demande ; chauffeur parti, absent ou qui vient de répondre : refus clair", async () => {
  answer({ replaced_token: "deja", switchable: false });
  expect(await switchDriver(token, "b", 5000)).toBe("deja");
  answer({}); estimate.mockResolvedValue({ totalCents: 5000, lines: [] });
  await expect(switchDriver(token, "parti", 5000)).rejects.toMatchObject({ reason: "unavailable" });
  estimate.mockRejectedValue(new PublicBookingError("unavailable"));
  await expect(switchDriver(token, "b", 5000)).rejects.toMatchObject({ reason: "unavailable" });
  estimate.mockResolvedValue({ totalCents: 5000, lines: [] });
  owner.mockImplementation(async (q: TemplateStringsArray) => { if (q.join("").includes("public_switch_driver")) throw Object.assign(new Error("x"), { code: "P0093" }); return [state]; });
  await expect(switchDriver(token, "b", 5000)).rejects.toMatchObject({ reason: "too_late" });
});
it("lien mal formé : aucune lecture", async () => {
  await expect(listAlternatives("x")).rejects.toMatchObject({ reason: "too_late" });
  expect(owner).not.toHaveBeenCalled();
});
