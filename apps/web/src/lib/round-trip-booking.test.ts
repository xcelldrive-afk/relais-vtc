import { beforeEach, describe, expect, it, vi } from "vitest";

// Aller-retour (0122) : un seul total, deux courses, tout ou rien. Données fictives.
const owner = vi.fn(), computeRoute = vi.fn(), instant = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
vi.mock("@/lib/route", async (orig) => ({ ...(await orig<typeof import("@/lib/route")>()), computeRoute: (...a: unknown[]) => computeRoute(...a) }));
vi.mock("@/lib/instant", async (orig) => ({ ...(await orig<typeof import("@/lib/instant")>()), instantDrivers: (...a: unknown[]) => instant(...a), instantAllowed: async () => true }));
const { comparePublicRide, estimatePublicRide, submitPublicRequest } = await import("./public-booking");
const { orderOffer, placeOrder, OrderPriceChanged } = await import("./orders/orders");
const { getOtherLeg } = await import("./round-trip");

const now = new Date("2026-12-17T12:00:00Z"), requestId = "123e4567-e89b-42d3-a456-426614174000";
const driver = { id: "d1", slug: "exemple", company_name: "Exemple", city: "Nantes", vehicle_label: null, vehicle_category: "berline", seats: 4, tariff: { baseCents: 1000, perKmCents: 150, perMinCents: 30, minimumCents: 2500 }, options: { child_seat: 200 } };
const gare = { label: "Gare de Nantes", lon: -1.5418, lat: 47.2173 }, aero = { label: "Aéroport", lon: -1.6078, lat: 47.1532 };
const ride = { pickup: gare, dropoff: aero, pickupAt: "2026-12-18T10:00", returnAt: "2026-12-20T18:00", passengers: 2, luggage: 1, options: {} };
// 32,39 € l'aller (11,309 km), 25,00 € le retour (minimum)
const contact = { requestId, displayedQuote: { totalCents: 3239 + 2500, routeSource: "ign" as const }, clientName: "Client Exemple", phone: "06 00 00 00 09", email: "", message: "Vol : AF1", returnMessage: "Vol : AF2", website: "", startedAt: String(now.getTime() - 60_000) };
let zones: unknown[], calls: { name: string; args: unknown[] }[], fail: Error | null;
beforeEach(() => {
  calls = []; fail = null; zones = [{ zone: "france", tariff: { baseCents: 1000, perKmCents: 200, perMinCents: 0, minimumCents: 2500, vanPct: 0, options: { child_seat: 300 } }, near_h: 2, far_h: 12, radius_km: 60 }];
  instant.mockReset().mockResolvedValue(new Set(["exemple"]));
  computeRoute.mockReset().mockImplementation(async (from: { lon: number }) => from.lon === gare.lon ? { distanceM: 11309, durationS: 1085, source: "google" } : { distanceM: 5000, durationS: 900, source: "ign" });
  owner.mockReset().mockImplementation(async (q: TemplateStringsArray, ...args: unknown[]) => {
    const name = /app\.(\w+)/.exec(q.join("?"))?.[1] ?? "?"; calls.push({ name, args });
    if (name === "public_driver") return [driver];
    if (name === "public_zone_tariff") return zones;
    if (/round_trip/.test(name)) { if (fail) throw fail; return [{ reference: "R-1", tracking_token: "a".repeat(24), return_token: "b".repeat(24) }]; }
    return [];
  });
});
const sent = (name: string) => calls.find((c) => c.name === name)?.args;

describe("chez un chauffeur", () => {
  it("un seul total, le détail dit quel trajet, et la source la moins sûre des deux", async () => {
    const e = await estimatePublicRide("exemple", ride, now);
    expect(e).toMatchObject({ totalCents: 5739, routeSource: "ign", instant: true, distanceM: 16309 });
    expect(e.lines[0]!.label).toBe("Aller : prise en charge"); expect(e.lines.at(-1)!.label).toMatch(/^Retour : /);
    expect(e.lines.reduce((n, l) => n + l.cents, 0)).toBe(5739);
  });
  it("les options comptent pour les deux trajets", async () => {
    expect((await estimatePublicRide("exemple", { ...ride, options: { child_seat: 1 } }, now)).totalCents).toBeGreaterThanOrEqual(5739 + 200);
  });
  it("même prix dans la liste des chauffeurs", async () => {
    owner.mockImplementation(async (q: TemplateStringsArray) => q.join("").includes("unnest") ? [] : [driver]);
    expect(await comparePublicRide(["exemple"], ride, now)).toMatchObject({ prices: { exemple: { cents: 5739, instant: true } }, routeSource: "ign" });
  });
  it("immédiat seulement si les deux le sont, avec 15 minutes entre les trajets", async () => {
    instant.mockResolvedValueOnce(new Set(["exemple"])).mockResolvedValueOnce(new Set());
    expect(await estimatePublicRide("exemple", ride, now)).not.toHaveProperty("instant");
    expect(await estimatePublicRide("exemple", { ...ride, returnAt: "2026-12-18T10:25" }, now)).not.toHaveProperty("instant");
    expect(await estimatePublicRide("exemple", { ...ride, returnAt: "2026-12-18T10:40" }, now)).toHaveProperty("instant", true);
  });
  it.each(["2026-12-18T09:00", "2026-12-18T10:10", "n'importe"])("retour impossible : %s", async (returnAt) => {
    await expect(estimatePublicRide("exemple", { ...ride, returnAt }, now)).rejects.toMatchObject({ reason: "returnAt" });
  });
  it("jamais avec une demande au réseau", async () => {
    await expect(estimatePublicRide("exemple", ride, now, true)).rejects.toMatchObject({ reason: "form" });
  });
  it("envoie les deux courses en une fois : adresses inversées, prix et message de chacune", async () => {
    expect(await submitPublicRequest("exemple", { ...ride, ...contact }, now)).toMatchObject({ reference: "R-1", trackingToken: "a".repeat(24) });
    const a = sent("public_round_trip_once")!, [out, back] = [a[2], a[3]].map((x) => JSON.parse(x as string));
    expect(a[0]).toBe(requestId); expect(a[1]).toMatch(/^[0-9a-f]{64}$/); expect(a[4]).toBeNull();
    expect(out).toMatchObject({ pickupLabel: "Gare de Nantes", dropoffLabel: "Aéroport", totalCents: 3239, message: "Vol : AF1", instantOk: true, pickupAt: "2026-12-18T09:00:00.000Z" });
    expect(back).toMatchObject({ pickupLabel: "Aéroport", dropoffLabel: "Gare de Nantes", totalCents: 2500, message: "Vol : AF2", instantOk: true, pickupAt: "2026-12-20T17:00:00.000Z" });
    expect(calls.some((c) => c.name === "public_booking_request_once")).toBe(false);
  });
  it("prix affiché différent du prix recalculé : rien n'est envoyé", async () => {
    await expect(submitPublicRequest("exemple", { ...ride, ...contact, displayedQuote: { totalCents: 3239, routeSource: "ign" } }, now)).rejects.toMatchObject({ name: "PublicQuoteChanged" });
    expect(sent("public_round_trip_once")).toBeUndefined();
  });
  it("si un des deux n'est pas libre tout de suite, le chauffeur répond aux deux", async () => {
    instant.mockResolvedValueOnce(new Set()).mockResolvedValueOnce(new Set(["exemple"]));
    await submitPublicRequest("exemple", { ...ride, ...contact }, now);
    for (const x of sent("public_round_trip_once")!.slice(2, 4)) expect(JSON.parse(x as string)).not.toHaveProperty("instantOk");
  });
  it("refus de la base traduit", async () => {
    fail = Object.assign(new Error("Trop de demandes"), { code: "P0001" });
    await expect(submitPublicRequest("exemple", { ...ride, ...contact }, now)).rejects.toMatchObject({ reason: "too_many" });
  });
});

describe("confirmé par Relais VTC", () => {
  const total = 3262 + 2500; // 10 € + 11,309 km × 2 €, puis minimum
  const order = { ...ride, ...contact, displayedTotal: String(total) };
  it("prix et options des deux trajets", async () => {
    const o = await orderOffer(ride, now);
    expect(o).toMatchObject({ ok: true, quote: { totalCents: total, options: { child_seat: 600 } } });
  });
  it("un devis aller-retour ne calcule qu’une fois chaque direction", async () => {
    const o = await orderOffer(ride, now);
    expect(o).toMatchObject({ ok: true, quote: { totalCents: total } });
    expect(computeRoute).toHaveBeenCalledTimes(2);
    expect(computeRoute.mock.calls.map(c=>c[0].lon).sort()).toEqual([gare.lon,aero.lon].sort());
    expect(calls.filter(c=>c.name==="public_zone_tariff")).toHaveLength(2);
  });
  it("le recalcul avec siège enfant reste borné à deux itinéraires et conserve le tarif des options", async () => {
    const o = await orderOffer({...ride,options:{child_seat:1}}, now);
    expect(o).toMatchObject({ok:true,quote:{totalCents:total+600,options:{child_seat:600}}});
    expect(computeRoute).toHaveBeenCalledTimes(2);
  });
  it("le délai sans chauffeur disponible reste vérifié sur chaque direction sans recalcul superflu", async () => {
    const soon={...ride,pickupAt:"2026-12-17T17:00"};
    await expect(orderOffer(soon,now)).resolves.toEqual({ok:false,reason:"soon",hours:12});
    expect(calls.some(c=>c.name==="order_drivers")).toBe(true);
    expect(computeRoute).toHaveBeenCalledTimes(2);
  });
  it("la confirmation refait ses propres deux calculs et refuse un prix devenu différent",async()=>{
    expect(await orderOffer(ride,now)).toMatchObject({ok:true,quote:{totalCents:total}});
    expect(computeRoute).toHaveBeenCalledTimes(2);
    computeRoute.mockImplementation(async()=>({distanceM:20000,durationS:2000,source:"google"}));
    await expect(placeOrder(order,now)).rejects.toBeInstanceOf(OrderPriceChanged);
    expect(computeRoute).toHaveBeenCalledTimes(4);
    expect(sent("place_round_trip")).toBeUndefined();
  });
  it("sans tarif de zone, rien n'est proposé", async () => { zones = []; expect(await orderOffer(ride, now)).toEqual({ ok: false, reason: "closed" }); });
  it("deux commandes en une fois, ou aucune si le prix a changé", async () => {
    await expect(placeOrder({ ...order, displayedTotal: "3262" }, now)).rejects.toBeInstanceOf(OrderPriceChanged);
    expect(sent("place_round_trip")).toBeUndefined();
    expect(await placeOrder(order, now)).toEqual({ reference: "R-1", trackingToken: "a".repeat(24) });
    const [out, back] = sent("place_round_trip")!.map((x) => JSON.parse(x as string));
    expect(out).toMatchObject({ requestId, totalCents: 3262, message: "Vol : AF1", pickupLabel: "Gare de Nantes" });
    expect(back).toMatchObject({ totalCents: 2500, message: "Vol : AF2", pickupLabel: "Aéroport" });
  });
  it("retour avant la fin de l'aller : refus", async () => {
    await expect(placeOrder({ ...order, returnAt: "2026-12-18T10:10" }, now)).rejects.toMatchObject({ reason: "returnAt" });
  });
});

describe("l'autre trajet sur la page de suivi", () => {
  const t = "a".repeat(24);
  it("lu par son jeton, en mots simples", async () => {
    owner.mockResolvedValue([{ token: "b".repeat(24), is_return: true, pickup_at: "2026-12-20T17:00:00Z", status: "draft" }]);
    expect(await getOtherLeg(t)).toEqual({ token: "b".repeat(24), isReturn: true, pickupAt: new Date("2026-12-20T17:00:00Z"), state: "en attente de confirmation" });
  });
  it("jeton mal formé sans requête ; panne ou trajet simple : rien, le suivi reste ouvert", async () => {
    expect(await getOtherLeg("../x")).toBeNull(); expect(owner).not.toHaveBeenCalled();
    owner.mockResolvedValue([]); expect(await getOtherLeg(t)).toBeNull();
    owner.mockRejectedValue(Object.assign(new Error(), { code: "42883" })); expect(await getOtherLeg(t)).toBeNull();
  });
});

// Paris : la durée réelle entre deux départs ne se déduit pas de l'heure sur le cadran.
describe("changement d’heure et réservations publiques",()=>{
 it("refuse dans le comparateur un retour qui précède la fin réelle de l’aller au printemps",async()=>{
  const spring={...ride,pickupAt:"2027-03-28T01:50",returnAt:"2027-03-28T03:05"};
  await expect(estimatePublicRide("exemple",spring,now)).rejects.toMatchObject({reason:"returnAt"});
  await expect(comparePublicRide(["exemple"],spring,now)).rejects.toMatchObject({reason:"returnAt"});
 });
 it("le comparateur et le devis utilisent la même durée réelle à l’automne",async()=>{
  const autumn={...ride,pickupAt:"2027-10-31T01:50",returnAt:"2027-10-31T02:10"};
  expect(await estimatePublicRide("exemple",autumn,now)).toHaveProperty("instant",true);
  expect(await comparePublicRide(["exemple"],autumn,now)).toMatchObject({prices:{exemple:{instant:true}}});
 });
 it("refuse l’heure de départ inexistante sans calculer d’itinéraire",async()=>{
  const {returnAt:_,...oneWay}=ride, missing={...oneWay,pickupAt:"2027-03-28T02:30"};
  await expect(estimatePublicRide("exemple",missing,now)).rejects.toMatchObject({reason:"pickupAt"});
  await expect(comparePublicRide(["exemple"],missing,now)).rejects.toMatchObject({reason:"pickupAt"});
  await expect(orderOffer(missing,now)).rejects.toMatchObject({reason:"pickupAt"});
  expect(computeRoute).not.toHaveBeenCalled();
 });
 it("refuse également l’heure de retour inexistante et ne lance pas un calcul partiel",async()=>{
  const missing={...ride,pickupAt:"2027-03-27T18:00",returnAt:"2027-03-28T02:30"};
  await expect(estimatePublicRide("exemple",missing,now)).rejects.toMatchObject({reason:"returnAt"});
  await expect(comparePublicRide(["exemple"],missing,now)).rejects.toMatchObject({reason:"returnAt"});
  await expect(orderOffer(missing,now)).rejects.toMatchObject({reason:"returnAt"});
  expect(computeRoute).not.toHaveBeenCalled();
 });
});
