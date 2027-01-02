import { beforeEach, describe, expect, it, vi } from "vitest";

const ME = "11111111-1111-4111-8111-111111111111", ID = "22222222-2222-4222-8222-222222222222", NOW = new Date("2026-12-29T09:00:00Z"), REF = "RV-2612-000042";
const src = { slug: "fictif", company: "Fictif", pickup_label: "Gare de Nantes", pickup_lon: -1.54, pickup_lat: 47.21, dropoff_label: "La Baule", dropoff_lon: -2.39, dropoff_lat: 47.28, pickup_at: "2026-12-21T07:00:00Z",
  passengers: 2, luggage: 1, options: { baby_seat: 1 }, client_name: "Client Fictif", phone: "+33600000001", email: null, booked: [] as string[] };
const driver = { slug: "fictif", company: "Fictif", city: "Nantes", vehicleLabel: null, vehicleCategory: "berline", seats: 4, tariff: { baseCents: 800, perKmCents: 190, perMinCents: 40, minimumCents: 2500 }, options: { baby_seat: 0 }, photoKey: null };
const state = { rows: [src] as unknown[], link: null as { slug: string } | null, driver: driver as typeof driver | null, source: "ign", near: true, slots: [] as { away: boolean; free: boolean }[], known: [] as unknown[], fail: null as { code: string; message?: string } | null };
const written: unknown[][] = [];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/client-links", () => ({ passengerClientLink: async () => state.link }));
vi.mock("@/lib/instant", () => ({ instantAllowed: async () => state.near }));
vi.mock("@/lib/pilot-config", () => ({ isAccountBookingEnabled: () => true }));
vi.mock("@/lib/route", () => ({ computeRoute: async () => ({ distanceM: 78000, durationS: 3600, source: state.source }) }));
vi.mock("@/lib/public-booking", async () => ({ getPublicDriver: async () => state.driver, isPublicRequestId: (s: string) => /^[0-9a-f-]{36}$/.test(s) }));
vi.mock("@/lib/db", () => ({
  withUser: async (_id: string, build: (sql: unknown) => unknown) => { build(() => null); return [state.rows]; },
  sqlOwner: () => async (s: TemplateStringsArray, ...values: unknown[]) => {
    const text = s.join("?");
    if (text.includes("public_booking_series")) { written.push(values); if (state.fail) throw Object.assign(new Error(state.fail.message ?? "x"), state.fail); return (JSON.parse(String(values[4])) as unknown[]).map((_, i) => ({ instant: i > 0 })); }
    if (text.includes("booking_series")) return state.known;
    return (values.find((v) => Array.isArray(v) && String((v as string[])[0]).includes("T")) as string[]).map((_, i) => ({ i: i + 1, ...(state.slots[i] ?? { away: false, free: true }) }));
  },
}));
const { bookSeries, previewSeries, SeriesChanged } = await import("./passenger-series");
const preview = (o = {}) => previewSeries(ME, REF, { days: [1], weeks: 3, time: "08:00", ...o }, NOW);
const book = async (rides?: unknown, reference: unknown = REF) => bookSeries(ME, { reference, requestId: ID, rides: rides ?? (await preview()).map(({ at, cents }) => ({ at, cents })) }, NOW);

beforeEach(() => { Object.assign(state, { rows: [src], link: null, driver, source: "ign", near: true, slots: [], known: [], fail: null }); written.length = 0; });

describe("prévoir une série", () => {
  it("chaque date a son prix et sa disponibilité", async () => {
    state.rows = [{ ...src, booked: ["2027-01-18T07:30:00Z"] }]; state.slots = [{ away: false, free: true }, { away: true, free: false }, { away: false, free: true }, { away: false, free: false }];
    const r = await preview({ weeks: 4 });
    expect(r.map((x) => [x.at, x.status])).toEqual([["2027-01-04T08:00", "free"], ["2027-01-11T08:00", "away"], ["2027-01-18T08:00", "booked"], ["2027-01-25T08:00", "ask"]]);
    expect(r.every((x) => Number.isInteger(x.cents) && x.cents > 2500)).toBe(true);
  });
  it("trajet non calculé, chauffeur retiré, autre chauffeur rattaché, option retirée ou voiture trop petite : aucun prix", async () => {
    state.source = "estimation"; await expect(preview()).rejects.toMatchObject({ reason: "route" }); state.source = "ign";
    state.driver = null; await expect(preview()).rejects.toMatchObject({ reason: "driver" });
    state.driver = { ...driver, options: {} as never }; await expect(preview()).rejects.toMatchObject({ reason: "driver" });
    state.driver = { ...driver, seats: 1 }; await expect(preview()).rejects.toMatchObject({ reason: "driver" }); state.driver = driver;
    state.link = { slug: "autre" }; await expect(preview()).rejects.toMatchObject({ reason: "driver" });
  });
  it("course d'un autre ou référence illisible", async () => {
    state.rows = []; await expect(preview()).rejects.toMatchObject({ reason: "source" });
    await expect(previewSeries(ME, "RV' OR 1=1", { days: [1], weeks: 1, time: "08:00" }, NOW)).rejects.toMatchObject({ reason: "source" });
  });
});
describe("réserver une série", () => {
  it("les dates choisies, aux prix montrés, en une seule fois", async () => {
    expect(await book()).toEqual({ count: 3, confirmed: 2 });
    expect(written).toHaveLength(1);
    const rides = JSON.parse(String(written[0]![4])) as Record<string, unknown>[];
    expect(rides[0]).toMatchObject({ slug: "fictif", instantOk: true, pickupAt: "2027-01-04T07:00:00.000Z", passengers: 2, options: { baby_seat: 1 }, phone: "+33600000001", channel: "page" });
    expect(rides[0]).not.toHaveProperty("linkedAccountId");
    state.link = { slug: "fictif" }; await book();
    expect((JSON.parse(String(written[1]![4])) as object[])[0]).toMatchObject({ linkedAccountId: ME });
  });
  it("prix ou disponibilité changés : rien n'est réservé, la liste à jour revient", async () => {
    const rides = (await preview()).map(({ at, cents }) => ({ at, cents }));
    await expect(book([{ ...rides[0]!, cents: 1 }])).rejects.toBeInstanceOf(SeriesChanged);
    state.slots = [{ away: true, free: false }];
    await expect(book(rides)).rejects.toMatchObject({ reason: "changed" });
    expect(written).toEqual([]);
  });
  it("double envoi : la base redonne les mêmes, sans recalcul", async () => {
    const rides = (await preview()).map(({ at, cents }) => ({ at, cents }));
    state.known = [{}]; state.source = "estimation";
    await book(rides); expect(written).toHaveLength(1);
  });
  it("liste vide, en double, passée ou trop longue", async () => {
    await expect(book([])).rejects.toMatchObject({ reason: "none" });
    const one = { at: "2027-01-04T08:00", cents: 100 };
    for (const bad of [[one, one], [{ at: "2026-12-01T08:00", cents: 100 }], Array.from({ length: 13 }, (_, i) => ({ at: `2027-02-${String(i + 1).padStart(2, "0")}T08:00`, cents: 1 })), [{ at: 4, cents: 1 }]]) await expect(book(bad)).rejects.toMatchObject({ reason: "choice" });
    expect(written).toEqual([]);
  });
  it("refus de la base traduits", async () => {
    for (const [fail, reason] of [[{ code: "P4090" }, "reused"], [{ code: "P4129" }, "overlap"], [{ code: "P0001", message: "Trop de demandes" }, "too_many"], [{ code: "P0002" }, "driver"]] as const) { state.fail = fail; await expect(book()).rejects.toMatchObject({ reason }); }
  });
});
