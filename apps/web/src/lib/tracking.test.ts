import { afterEach,beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { cancelByClient, clientStatusText, getTracking, TrackingError, trackingUrl } = await import("./tracking");

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv_-";
beforeEach(() => owner.mockReset());
afterEach(()=>vi.unstubAllEnvs());

describe("trackingUrl", () => {
  it("adresse du site + /suivi/<jeton>", () => {
    expect(trackingUrl("https://relais.example/", TOKEN)).toBe(`https://relais.example/suivi/${TOKEN}`);
  });
});

describe("getTracking", () => {
  it.each(["", "court", `${TOKEN}x`, "AbCdEfGhIjKlMnOpQrStUv/="])("jeton mal formé %j : null sans requête", async (t) => {
    expect(await getTracking(t)).toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });

  it("jeton inconnu : null", async () => {
    owner.mockResolvedValueOnce([]);
    expect(await getTracking(TOKEN)).toBeNull();
    expect(owner.mock.calls[0]!.slice(1)).toEqual([TOKEN]);
  });

  it("pilote réseau : état fiable issu de la base, aucune promesse d'attribution",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");
    owner.mockResolvedValueOnce([{reference:"RV-2612-000001",status:"confirmed",pickup_at:"2026-12-20T08:00:00Z",pickup_address:"Gare",dropoff_address:"Aéroport",total_cents:"7000",owner_company:"XCELL",driver_company:"XCELL",driver_phone:"+33600000002",vehicle_label:"Fictif",plate:null,can_cancel:true,network_state:"pending"}]);
    expect(await getTracking(TOKEN)).toMatchObject({networkState:"pending"});
    expect(String(owner.mock.calls[0]![0])).toContain("app.public_network_tracking");
    expect(owner).toHaveBeenCalledTimes(1);
  });
  it("convertit la ligne", async () => {
    owner.mockResolvedValueOnce([{
      reference: "RV-2612-000001", status: "accepted", pickup_at: "2026-12-20T08:00:00Z", pickup_address: "Gare", dropoff_address: "Aéroport",
      total_cents: "7000", owner_company: "XCELL", driver_company: "WMN VTC", driver_phone: "+33600000002", vehicle_label: "Skoda Superb",
      plate: "BB-456-BB", can_cancel: true, can_review: false, reviewed: false,
    }]);
    expect(await getTracking(TOKEN)).toEqual({
      reference: "RV-2612-000001", status: "accepted", pickupAt: new Date("2026-12-20T08:00:00Z"), pickupAddress: "Gare", dropoffAddress: "Aéroport",
      totalCents: 7000, ownerCompany: "XCELL", driverCompany: "WMN VTC", driverPhone: "+33600000002", vehicleLabel: "Skoda Superb",
      plate: "BB-456-BB", canCancel: true, canReview: false, reviewed: false,
    });
  });
});

describe("cancelByClient", () => {
  it("jeton mal formé : introuvable sans requête", async () => {
    await expect(cancelByClient("x")).rejects.toMatchObject({ reason: "not_found" });
    expect(owner).not.toHaveBeenCalled();
  });

  it("annule et renvoie la référence", async () => {
    owner.mockResolvedValueOnce([{ reference: "RV-1" }]);
    await expect(cancelByClient(TOKEN)).resolves.toBe("RV-1");
  });

  it("trop tard ou déjà annulée : too_late ; inconnue : not_found", async () => {
    owner.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "P0001" }));
    await expect(cancelByClient(TOKEN)).rejects.toMatchObject({ reason: "too_late" });
    owner.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "P0002" }));
    await expect(cancelByClient(TOKEN)).rejects.toBeInstanceOf(TrackingError);
  });
});

describe("clientStatusText", () => {
  it.each([
    ["draft", "Demande reçue", "Le chauffeur vous recontacte pour confirmer la course."],
    ["confirmed", "Course confirmée", "Votre chauffeur sera là à l'heure prévue."],
    ["accepted", "Course confirmée", "Votre chauffeur sera là à l'heure prévue."],
    ["en_route", "Votre chauffeur est en route", "Il arrive au point de départ."],
    ["arrived", "Votre chauffeur est sur place", "Il vous attend au point de départ."],
    ["on_board", "Bon trajet", "Vous êtes à bord."],
    ["completed", "Course terminée", "Merci d'avoir voyagé avec nous."],
    ["cancelled", "Course annulée", "Cette course n'aura pas lieu."],
    ["no_show", "Course close", "Le chauffeur ne vous a pas trouvé au point de départ."],
  ])("%s", (s, title, detail) => {
    expect(clientStatusText(s)).toEqual({ title, detail });
  });

  it.each(["required","pending","expired","failed","review_required","unavailable"] as const)("acceptation chauffeur sans paiement %s ne promet pas la course",state=>{
    expect(clientStatusText("accepted",false,state).title).not.toBe("Course confirmée");
    expect(clientStatusText("accepted",false,"paid").title).toBe("Course confirmée");
  });
  it("réseau confirmé par le référent mais sans chauffeur attribué : attente, pas de promesse",()=>{
    expect(clientStatusText("confirmed",true)).toMatchObject({title:"Recherche d’un chauffeur du réseau"});
  });
  it("état inconnu : texte neutre", () => {
    expect(clientStatusText("autre")).toEqual({ title: "Suivi de la course", detail: "" });
  });
});

describe("submitReview", () => {
  it("note de 1 à 5, commentaire et nom facultatifs, nettoyés", async () => {
    const { submitReview } = await import("./tracking");
    owner.mockResolvedValueOnce([]);
    await submitReview(TOKEN, { rating: 5, comment: "  Parfait  ", name: " Mme D. " });
    expect(owner.mock.calls[0]!.slice(1)).toEqual([TOKEN, 5, "Parfait", "Mme D."]);
  });

  it.each([
    [{ rating: 0, comment: "", name: "" }, "rating"],
    [{ rating: 6, comment: "", name: "" }, "rating"],
    [{ rating: 4, comment: "x".repeat(501), name: "" }, "comment"],
    [{ rating: 4, comment: "", name: "x".repeat(41) }, "name"],
  ])("refus %#", async (input, reason) => {
    const { submitReview } = await import("./tracking");
    await expect(submitReview(TOKEN, input)).rejects.toMatchObject({ reason });
    expect(owner).not.toHaveBeenCalled();
  });

  it("course pas terminée ou trop ancienne : closed ; déjà noté : already ; inconnue : not_found", async () => {
    const { submitReview } = await import("./tracking");
    owner.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "P0001" }));
    await expect(submitReview(TOKEN, { rating: 4, comment: "", name: "" })).rejects.toMatchObject({ reason: "closed" });
    owner.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "23505" }));
    await expect(submitReview(TOKEN, { rating: 4, comment: "", name: "" })).rejects.toMatchObject({ reason: "already" });
    await expect(submitReview("x", { rating: 4, comment: "", name: "" })).rejects.toMatchObject({ reason: "not_found" });
  });
});
