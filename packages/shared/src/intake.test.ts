import { describe, expect, it } from "vitest";
import { IntakeFormatError, normalizeDraft, RAW_DRAFT_JSON_SCHEMA } from "./intake";

const now = new Date("2026-12-16T13:00:00Z");
const base = {
  isRideRequest: true,
  pickupAt: "2026-12-18T06:00",
  pickupAddress: "Gare de Nantes",
  dropoffAddress: "Aéroport Nantes Atlantique",
  passengers: 1,
};

describe("normalizeDraft", () => {
  it("remplit le brouillon de la maquette", () => {
    const d = normalizeDraft(
      {
        isRideRequest: true,
        pickupAt: "2026-12-18T06:00",
        pickupAddress: "8 bd Guist'hau, Nantes",
        dropoffAddress: "Aéroport Nantes Atlantique",
        passengers: 3,
        luggage: 4,
        flightNumber: "af7731",
        childAges: [4],
        clientName: "Sophie",
        clientPhone: "06 12 34 56 78",
      },
      now,
    );
    expect(d.flightNumber).toBe("AF 7731");
    expect(d.clientPhone).toBe("+33612345678");
    expect(d.optionChoices).toEqual([["child_seat", "booster"]]);
    expect(d.vehicleCategory).toBe("van");
    expect([...d.uncertain].sort()).toEqual(["options", "vehicleCategory"]);
  });

  it("ajoute directement un siège quand l'âge ne laisse pas de choix", () => {
    expect(normalizeDraft({ ...base, childAges: [2, 7] }, now).options).toEqual({ child_seat: 1, booster: 1 });
  });

  it("garde les options demandées explicitement", () => {
    expect(normalizeDraft({ ...base, options: ["welcome_sign"] }, now).options).toEqual({ welcome_sign: 1 });
  });

  it("marque à vérifier une heure passée ou à plus de 400 jours", () => {
    expect(normalizeDraft({ ...base, pickupAt: "2026-12-15T10:00" }, now).uncertain).toContain("pickupAt");
    expect(normalizeDraft({ ...base, pickupAt: "2028-03-01T10:00" }, now).uncertain).toContain("pickupAt");
  });

  it("lit l'heure en heure de Paris", () => {
    // 13:00 UTC = 14:00 à Paris : 13:30 locale est déjà passée, 14:30 ne l'est pas.
    expect(normalizeDraft({ ...base, pickupAt: "2026-12-16T13:30" }, now).uncertain).toContain("pickupAt");
    expect(normalizeDraft({ ...base, pickupAt: "2026-12-16T14:30" }, now).uncertain).not.toContain("pickupAt");
  });

  it("marque à vérifier une heure illisible", () => {
    const d = normalizeDraft({ ...base, pickupAt: "vendredi matin" }, now);
    expect(d.pickupAt).toBeNull();
    expect(d.uncertain).toContain("pickupAt");
  });

  it("marque à vérifier les champs obligatoires absents", () => {
    const d = normalizeDraft({ isRideRequest: true }, now);
    expect(d.uncertain).toEqual(expect.arrayContaining(["pickupAt", "pickupAddress", "dropoffAddress"]));
  });

  it("borne passagers (1 à 8) et bagages (0 à 12)", () => {
    const d = normalizeDraft({ ...base, passengers: 12, luggage: -1 }, now);
    expect([d.passengers, d.luggage]).toEqual([null, null]);
    expect(d.uncertain).toEqual(expect.arrayContaining(["passengers", "luggage"]));
  });

  it("ne reprend jamais un prix", () => {
    const d = normalizeDraft({ ...base, price: 5000, totalCents: 0, notes: "Le client propose 50 €" }, now);
    expect(Object.keys(d)).not.toContain("price");
    expect(Object.keys(d)).not.toContain("totalCents");
    expect(d.notes).toBe("Le client propose 50 €");
  });

  it("garde un numéro illisible à vérifier", () => {
    const d = normalizeDraft({ ...base, clientPhone: "12 34" }, now);
    expect(d.clientPhone).toBeNull();
    expect(d.uncertain).toContain("clientPhone");
  });

  it("garde un numéro de vol illisible à vérifier", () => {
    const d = normalizeDraft({ ...base, flightNumber: "le vol de Paris" }, now);
    expect(d.flightNumber).toBeNull();
    expect(d.uncertain).toContain("flightNumber");
  });

  it("renvoie un brouillon vide si ce n'est pas une demande de course", () => {
    const d = normalizeDraft({ isRideRequest: false, pickupAddress: "inventée" }, now);
    expect(d).toMatchObject({ isRideRequest: false, pickupAddress: null, uncertain: [] });
  });

  it("refuse une réponse hors format", () => {
    expect(() => normalizeDraft({ passengers: "trois" }, now)).toThrow(IntakeFormatError);
  });
});

describe("RAW_DRAFT_JSON_SCHEMA", () => {
  it("décrit un objet sans champ de prix", () => {
    expect(RAW_DRAFT_JSON_SCHEMA.type).toBe("object");
    expect(Object.keys(RAW_DRAFT_JSON_SCHEMA.properties ?? {})).not.toContain("price");
    expect(RAW_DRAFT_JSON_SCHEMA.required).toEqual(["isRideRequest"]);
  });
});
