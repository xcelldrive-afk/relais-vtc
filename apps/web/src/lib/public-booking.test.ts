import { beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const computeRoute = vi.fn();
vi.mock("@/lib/route", async (orig) => ({ ...(await orig<typeof import("@/lib/route")>()), computeRoute: (...a: unknown[]) => computeRoute(...a) }));
const instant = vi.fn(async (): Promise<Set<string>> => new Set()), allowed = vi.fn(async () => false);
vi.mock("@/lib/instant", () => ({ instantDrivers: () => instant(), instantAllowed: () => allowed() }));
const { comparePublicRide, estimatePublicRide, getPublicDriver, getPublicPartner, getSlugRedirect, PublicBookingError, submitPublicRequest } = await import("./public-booking");

const now = new Date("2026-12-17T12:00:00Z");
const driverRow = {
  id: "d1", slug: "goloire-cab", company_name: "Goloire Cab", city: "Nantes", vehicle_label: "Peugeot 508", vehicle_category: "berline", seats: 4,
  tariff: { baseCents: 1000, perKmCents: 150, perMinCents: 30, minimumCents: 2500 }, options: { child_seat: 0, welcome_sign: 500 },
};
const ride = {
  pickup: { label: "Gare de Nantes", lon: -1.5418, lat: 47.2173 },
  dropoff: { label: "Aéroport", lon: -1.6078, lat: 47.1532 },
  pickupAt: "2026-12-18T06:00",
  passengers: 2,
  luggage: 1,
  options: { child_seat: 1 },
};
const contact = { displayedQuote: { totalCents: 3239, routeSource: "google" as const }, clientName: "Mme Durand", phone: "06 00 00 00 09", email: "", message: "Vol AF 123", website: "", startedAt: String(now.getTime() - 60_000) };

beforeEach(() => {
  owner.mockReset();
  computeRoute.mockReset();
  computeRoute.mockResolvedValue({ distanceM: 11309, durationS: 1085, source: "google" });
});

describe("getPublicDriver", () => {
  it("lien mal formé : null sans requête", async () => {
    await expect(getPublicDriver("../admin")).resolves.toBeNull();
    await expect(getPublicDriver("espace")).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });
  it("profil converti", async () => {
    owner.mockResolvedValue([driverRow]);
    await expect(getPublicDriver("goloire-cab")).resolves.toMatchObject({ company: "Goloire Cab", seats: 4, options: { child_seat: 0, welcome_sign: 500 } });
    await expect(getPublicDriver("goloire-cab")).resolves.toMatchObject({ photoKey: null });
    owner.mockResolvedValue([{ ...driverRow, vehicle_photo: "vehicles/d1/p.jpg" }]);
    await expect(getPublicDriver("goloire-cab")).resolves.toMatchObject({ photoKey: "vehicles/d1/p.jpg" });
  });
});

describe("estimatePublicRide", () => {
  it("prix calculé avec la grille du chauffeur et ses options", async () => {
    owner.mockResolvedValue([driverRow]);
    const e = await estimatePublicRide("goloire-cab", ride, now);
    // 10 € + 11,309 km × 1,50 € + 18,08 min × 0,30 € = 10 + 16,96 + 5,43 = 32,39 € ; siège offert
    expect(e.totalCents).toBe(3239);
    expect(e.routeSource).toBe("google");
  });

  it("majoration de nuit : 6 h du matin majoré, midi non ; même prix dans la comparaison", async () => {
    const night = { ...driverRow, tariff: { ...driverRow.tariff, surcharge: { nightPct: 20, nightFrom: 20, nightTo: 7, sundayPct: 0 } } };
    owner.mockImplementation(async (t: TemplateStringsArray) => (t.join("").includes("unnest") ? [] : [night]));
    const e = await estimatePublicRide("goloire-cab", ride, now);
    expect(e.totalCents).toBe(3239 + 648);
    expect(e.lines.at(-1)?.cents ?? 0).toBeLessThan(e.totalCents);
    expect(e.lines.map((l) => l.label)).toContain("Majoration de nuit (+20 %)");
    expect((await comparePublicRide(["goloire-cab"], ride, now)).prices["goloire-cab"]).toEqual({ cents: 3887 });
    expect((await estimatePublicRide("goloire-cab", { ...ride, pickupAt: "2026-12-18T12:00" }, now)).totalCents).toBe(3239);
  });

  it.each([
    ["options", { options: { booster: 1 } }],
    ["passengers", { passengers: 5 }],
    ["pickupAt", { pickupAt: "2026-12-17T13:30" }],
    ["pickup", { pickup: { label: "Londres", lon: -0.12, lat: 51.5 } }],
  ])("refus : %s", async (field, patch) => {
    owner.mockResolvedValue([driverRow]);
    await expect(estimatePublicRide("goloire-cab", { ...ride, ...patch }, now)).rejects.toMatchObject({ reason: field });
  });

  it("chauffeur introuvable : not_found", async () => {
    owner.mockResolvedValue([]);
    await expect(estimatePublicRide("inconnu", ride, now)).rejects.toMatchObject({ reason: "not_found" });
  });

  it("demande réseau : estimation possible même si le référent est indisponible",async()=>{
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{unavailable:true}]);
    expect(await estimatePublicRide("goloire-cab",ride,now,true)).toMatchObject({totalCents:3239});
    expect(owner).toHaveBeenCalledTimes(1);
  });
  it("chauffeur absent à cette date : unavailable, sans calcul d'itinéraire", async () => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: true }]);
    await expect(estimatePublicRide("goloire-cab", ride, now)).rejects.toMatchObject({ reason: "unavailable" });
    expect(owner.mock.calls[1]!.slice(1)).toEqual(["goloire-cab", "2026-12-18T05:00:00.000Z"]);
    expect(computeRoute).not.toHaveBeenCalled();
  });
});

describe("submitPublicRequest", () => {
  const requestId = "9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3";
  it("demande rattachée : identité dans l'empreinte et la charge SQL",async()=>{
    const passenger="11111111-1111-4111-8111-111111111111";
    owner.mockResolvedValueOnce([]).mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{unavailable:false}]).mockResolvedValueOnce([{reference:"RV-2612-000020",tracking_token:null}]);
    await submitPublicRequest("goloire-cab",{...ride,...contact,requestId} as never,now,passenger);
    const linkedFingerprint=owner.mock.calls[0]![2];
    expect(JSON.parse(owner.mock.calls[3]![3])).toMatchObject({linkedAccountId:passenger});
    owner.mockReset();owner.mockResolvedValueOnce([{reference:"RV-2612-000020",tracking_token:null}]);
    await submitPublicRequest("goloire-cab",{...ride,...contact,requestId} as never,now);
    expect(owner.mock.calls[0]![2]).not.toBe(linkedFingerprint);
  });
  it("association révoquée au moment de la transaction : erreur dédiée",async()=>{
    owner.mockResolvedValueOnce([]).mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{unavailable:false}]).mockRejectedValueOnce(Object.assign(new Error("Rattachement non valide"),{code:"P4091"}));
    await expect(submitPublicRequest("goloire-cab",{...ride,...contact,requestId} as never,now,"11111111-1111-4111-8111-111111111111")).rejects.toMatchObject({reason:"account_link"});
  });
  it("restitue le même reçu avant d'interroger le chauffeur, le tarif ou Google", async () => {
    owner.mockResolvedValueOnce([{ reference: "RV-2612-000020", tracking_token: "TEST_TOKEN" }]);
    const r = await submitPublicRequest("goloire-cab", { ...ride, ...contact, requestId } as never, now);
    expect(r).toEqual({ reference: "RV-2612-000020", trackingToken: "TEST_TOKEN" });
    expect(owner).toHaveBeenCalledTimes(1);
    expect(String(owner.mock.calls[0]![0])).toContain("app.public_booking_replay");
    expect(owner.mock.calls[0]?.[1]).toBe(requestId);
    expect(owner.mock.calls[0]?.[2]).toMatch(/^[a-f0-9]{64}$/);
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("locataire réseau : choix figé dans l'empreinte et la charge SQL",async()=>{
    const passenger="11111111-1111-4111-8111-111111111111";
    owner.mockResolvedValueOnce([]).mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{reference:"RV-2612-000020",tracking_token:null}]);
    await submitPublicRequest("goloire-cab",{...ride,...contact,requestId} as never,now,passenger,true);
    const networkFingerprint=owner.mock.calls[0]![2];
    expect(JSON.parse(owner.mock.calls[2]![3])).toMatchObject({linkedAccountId:passenger,networkRequested:true});
    owner.mockReset();owner.mockResolvedValueOnce([{reference:"RV-2612-000020",tracking_token:null}]);
    await submitPublicRequest("goloire-cab",{...ride,...contact,requestId} as never,now,passenger);
    expect(owner.mock.calls[0]![2]).not.toBe(networkFingerprint);
  });
  it("crée la réservation une seule fois via le wrapper transactionnel", async () => {
    owner.mockResolvedValueOnce([]).mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }])
      .mockResolvedValueOnce([{ reference: "RV-2612-000020", tracking_token: "TEST_TOKEN" }]);
    const r = await submitPublicRequest("goloire-cab", { ...ride, ...contact, requestId } as never, now);
    expect(r.reference).toBe("RV-2612-000020");
    expect(String(owner.mock.calls[3]![0])).toContain("app.public_booking_request_once");
    expect(owner.mock.calls[3]?.[2]).toBe(owner.mock.calls[0]?.[2]);
    expect(owner).toHaveBeenCalledTimes(4);
  });

  it("un formulaire réutilisé avec d'autres coordonnées ne renvoie ni nouvelle course ni reçu", async () => {
    owner.mockRejectedValueOnce(Object.assign(new Error("Conflit de tentative"), { code: "P4090" }));
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, requestId } as never, now))
      .rejects.toMatchObject({ reason: "request_reused" });
    expect(owner).toHaveBeenCalledTimes(1);
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("refuse un identifiant de tentative mal formé avant accès à la base", async () => {
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, requestId: "trop-court" } as never, now))
      .rejects.toMatchObject({ reason: "request_invalid" });
    expect(owner).not.toHaveBeenCalled();
  });

  it.each([
    { totalCents: 2999, routeSource: "google" },
    { totalCents: 3239, routeSource: "estimation" },
    undefined,
  ])("exige un nouvel accord avant insertion si le prix affiché diffère (%j)", async (displayedQuote) => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]);
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, displayedQuote } as never, now))
      .rejects.toMatchObject({ quote: { totalCents: 3239, routeSource: "google" } });
    expect(owner).toHaveBeenCalledTimes(2);
  });

  it("le serveur recalcule le prix (un montant envoyé par le navigateur est ignoré)", async () => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b1", reference: "RV-2612-000020" }])
      .mockResolvedValueOnce([{ tracking_token: "AbCdEfGhIjKlMnOpQrStUv_-" }]);
    const r = await submitPublicRequest("goloire-cab", { ...ride, ...contact, totalCents: 1 } as never, now);
    expect(r).toEqual({ reference: "RV-2612-000020", trackingToken: "AbCdEfGhIjKlMnOpQrStUv_-" });
    expect(owner.mock.calls[3]!.slice(1)).toEqual(["b1"]);
    const payload = JSON.parse(owner.mock.calls[2]![1] as string);
    expect(payload).toMatchObject({ slug: "goloire-cab", totalCents: 3239, phone: "+33600000009", clientName: "Mme Durand", message: "Vol AF 123", passengers: 2 });
    expect(payload.pickupAt).toBe("2026-12-18T05:00:00.000Z");
  });

  it("code partenaire normalisé et transmis ; code mal formé : pas de partenaire", async () => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b1", reference: "RV-1" }]);
    await submitPublicRequest("goloire-cab", { ...ride, ...contact, partnerCode: " AB12CD34 " }, now);
    expect(JSON.parse(owner.mock.calls[2]![1] as string).partnerCode).toBe("ab12cd34");
    owner.mockReset();
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b2", reference: "RV-2" }]);
    await submitPublicRequest("goloire-cab", { ...ride, ...contact, partnerCode: "'; DROP" }, now);
    expect(JSON.parse(owner.mock.calls[2]![1] as string)).not.toHaveProperty("partnerCode");
  });

  it("origine : QR code transmis, sinon page", async () => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b1", reference: "RV-1" }]);
    await submitPublicRequest("goloire-cab", { ...ride, ...contact, channel: "qr" }, now);
    expect(JSON.parse(owner.mock.calls[2]![1] as string).channel).toBe("qr");
    owner.mockReset();
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b2", reference: "RV-2" }]);
    await submitPublicRequest("goloire-cab", { ...ride, ...contact, channel: "pirate" }, now);
    expect(JSON.parse(owner.mock.calls[2]![1] as string).channel).toBe("page");
  });

  it("champ piège rempli (robot) : refus sans création", async () => {
    owner.mockResolvedValue([driverRow]);
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, website: "http://spam" }, now)).rejects.toMatchObject({ reason: "bot" });
    expect(owner).toHaveBeenCalledTimes(0);
  });

  it("formulaire envoyé en moins de 3 secondes : refus (robot)", async () => {
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, startedAt: String(now.getTime() - 1000) }, now)).rejects.toMatchObject({ reason: "bot" });
  });

  it.each([
    ["clientName", { clientName: "A" }],
    ["phone", { phone: "12" }],
    ["email", { email: "pas-un-mail" }],
  ])("coordonnées invalides : %s", async (field, patch) => {
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact, ...patch }, now)).rejects.toMatchObject({ reason: field });
  });

  it("limite atteinte côté base : too_many", async () => {
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockRejectedValueOnce(Object.assign(new Error("Trop de demandes"), { code: "P0001" }));
    await expect(submitPublicRequest("goloire-cab", { ...ride, ...contact }, now)).rejects.toMatchObject({ reason: "too_many" });
  });
});

it("PublicBookingError porte sa raison", () => {
  expect(new PublicBookingError("phone").reason).toBe("phone");
});

describe("getPublicPartner", () => {
  it("code ou lien mal formé : null sans requête", async () => {
    await expect(getPublicPartner("goloire-cab", "xx")).resolves.toBeNull();
    await expect(getPublicPartner("espace", "ab12cd34")).resolves.toBeNull();
    await expect(getPublicPartner("goloire-cab", undefined)).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });
  it("nom du partenaire actif, sinon null", async () => {
    owner.mockResolvedValueOnce([{ name: "Hôtel du Port" }]);
    await expect(getPublicPartner("goloire-cab", "AB12CD34")).resolves.toBe("Hôtel du Port");
    expect(owner.mock.calls[0]!.slice(1)).toEqual(["goloire-cab", "ab12cd34"]);
    owner.mockResolvedValueOnce([]);
    await expect(getPublicPartner("goloire-cab", "ab12cd34")).resolves.toBeNull();
  });
});

describe("getSlugRedirect", () => {
  it("ancien lien → lien actuel ; mal formé ou réservé : null sans requête", async () => {
    await expect(getSlugRedirect("../x")).resolves.toBeNull();
    await expect(getSlugRedirect("espace")).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
    owner.mockResolvedValueOnce([{ slug: "xcell-nantes" }]);
    await expect(getSlugRedirect("Test-A")).resolves.toBe("xcell-nantes");
    expect(owner.mock.calls[0]!.slice(1)).toEqual(["test-a"]);
    owner.mockResolvedValueOnce([]);
    await expect(getSlugRedirect("inconnu")).resolves.toBeNull();
  });
});

describe("historique autonome",()=>{
 const id="11111111-1111-4111-8111-111111111111", requestId="9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3";
 it("réserve et associe dans une seule fonction SQL, après replay privé",async()=>{
 vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("VERCEL_GIT_COMMIT_REF","release/pilote-chauffeurs-v1");vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING","1");
 try{owner.mockResolvedValueOnce([]).mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{unavailable:false}]).mockResolvedValueOnce([{reference:"RV-TEST",tracking_token:null}]);
 await expect(submitPublicRequest("goloire-cab",{...ride,...contact,requestId},now,undefined,false,id)).resolves.toEqual({reference:"RV-TEST",trackingToken:null});
 expect(owner.mock.calls[0]![0].join("")).toContain("app.public_booking_account_replay");expect(owner.mock.calls[0]!.at(-1)).toBe(id);
 expect(owner.mock.calls[3]![0].join("")).toContain("app.public_booking_account_once");expect(owner.mock.calls[3]!.at(-1)).toBe(id);
 const payload=JSON.parse(owner.mock.calls[3]![3]);expect(payload).not.toHaveProperty("linkedAccountId");expect(payload).not.toHaveProperty("networkRequested");
 }finally{vi.unstubAllEnvs();}
 });
 it("refuse avant la base si drapeau absent",async()=>{await expect(submitPublicRequest("goloire-cab",{...ride,...contact,requestId},now,undefined,false,id)).rejects.toMatchObject({reason:"account_link"});expect(owner).not.toHaveBeenCalled();});
});

describe("comparePublicRide", () => {
  const cheaper = { ...driverRow, slug: "b", tariff: { ...driverRow.tariff, perKmCents: 100 } };
  // Chauffeur par chauffeur, puis la liste des absents.
  const base = (rows: Record<string, unknown>, away: string[] = []) => owner.mockImplementation(async (strings: TemplateStringsArray, ...v: unknown[]) =>
    strings.join("").includes("unnest") ? away.map((slug) => ({ slug })) : rows[String(v[0])] ? [rows[String(v[0])]] : []);

  it("un seul itinéraire, chaque grille ; même prix que la page du chauffeur sans option", async () => {
    base({ "goloire-cab": driverRow, b: cheaper });
    const r = await comparePublicRide(["goloire-cab", "b", "b", "inconnu"], ride, now);
    expect(r.prices).toEqual({ "goloire-cab": { cents: 3239 }, b: { cents: 2674 } });
    expect(computeRoute).toHaveBeenCalledTimes(1);
    expect(await estimatePublicRide("b", { ...ride, options: {} }, now)).toMatchObject({ totalCents: 2674 });
  });
  it("absent ou sans assez de places : indisponible, jamais un prix", async () => {
    base({ "goloire-cab": driverRow, b: { ...cheaper, seats: 1 } }, ["goloire-cab"]);
    expect((await comparePublicRide(["goloire-cab", "b"], ride, now)).prices).toEqual({ "goloire-cab": { unavailable: true }, b: { unavailable: true } });
  });
  it("option demandée : comptée au prix du chauffeur, et indisponible chez celui qui ne la propose pas", async () => {
    base({ "goloire-cab": driverRow, b: { ...cheaper, options: {} } });
    const r = await comparePublicRide(["goloire-cab", "b"], { ...ride, options: { welcome_sign: 1 } }, now);
    expect(r.prices).toEqual({ "goloire-cab": { cents: 3739 }, b: { unavailable: true } });
  });
  it("trajet passé, hors de France ou incomplet : refusé avant tout calcul", async () => {
    for (const bad of [{ ...ride, pickupAt: "2026-12-17T12:30" }, { ...ride, dropoff: { label: "Madrid", lon: -3.7, lat: 40.4 } }, { ...ride, passengers: 9 }, {}]) {
      await expect(comparePublicRide(["goloire-cab"], bad, now)).rejects.toBeInstanceOf(PublicBookingError);
    }
    expect(computeRoute).not.toHaveBeenCalled();
  });
});

describe("confirmation immédiate", () => {
  it("annoncée seulement au chauffeur libre, transmise à la base avec la demande", async () => {
    owner.mockResolvedValue([driverRow]);
    expect(await estimatePublicRide("goloire-cab", ride, now)).not.toHaveProperty("instant");
    instant.mockResolvedValueOnce(new Set(["goloire-cab"]));
    expect(await estimatePublicRide("goloire-cab", ride, now)).toMatchObject({ instant: true });
    owner.mockReset();
    owner.mockResolvedValueOnce([driverRow]).mockResolvedValueOnce([{ unavailable: false }]).mockResolvedValueOnce([{ booking_id: "b", reference: "RV-2612-000021" }]).mockResolvedValue([]);
    allowed.mockResolvedValueOnce(true);
    await submitPublicRequest("goloire-cab", { ...ride, ...contact }, now);
    const sent = owner.mock.calls.flat().find((v) => typeof v === "string" && v.includes("totalCents")) as string;
    expect(JSON.parse(sent)).toMatchObject({ instantOk: true });
  });
});
