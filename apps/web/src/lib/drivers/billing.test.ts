import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { BillingInputError, getBilling, parseBilling, saveBilling } = await import("./billing");

const D = "11111111-1111-1111-1111-111111111111";
const ok = { address: "1 rue de Test, 44000 Nantes", siret: "123 456 789 00011", vatRegime: "assujetti", vatNumber: "fr 12 345678901", vtcRegistry: "EVTC044000001", make: "Peugeot", model: "508", plate: "aa-123-aa" };

beforeEach(() => db.reset());

describe("parseBilling", () => {
  it("nettoie le SIRET, le numéro de TVA et l'immatriculation", () => {
    expect(parseBilling(ok)).toEqual({
      address: "1 rue de Test, 44000 Nantes", siret: "12345678900011", vatRegime: "assujetti", vatNumber: "FR12345678901",
      vtcRegistry: "EVTC044000001", make: "Peugeot", model: "508", plate: "AA-123-AA",
    });
  });

  it.each([
    ["siret", { siret: "1234" }],
    ["vatNumber", { vatNumber: "DE123" }],
    ["vatRegime", { vatRegime: "" }],
    ["address", { address: "x" }],
    ["vatNumber", { vatRegime: "assujetti", vatNumber: "" }],
    ["vehicle", { make: "", model: "", plate: "AA-123-AA" }],
  ])("refus clair : %s", (fieldName, patch) => {
    expect(() => parseBilling({ ...ok, ...patch })).toThrow(expect.objectContaining({ field: fieldName }));
  });

  it("franchise : le numéro de TVA est facultatif ; champs vides → null", () => {
    expect(parseBilling({ ...ok, vatRegime: "franchise", vatNumber: "", vtcRegistry: "", plate: "", make: "", model: "" })).toMatchObject({
      vatRegime: "franchise", vatNumber: null, vtcRegistry: null, plate: null, make: null, model: null,
    });
  });
});

describe("saveBilling", () => {
  it("met à jour la fiche et le véhicule actif sous la session du chauffeur", async () => {
    db.replies.push([[], [{ id: "v1" }]]);
    await saveBilling(D, ok);
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("UPDATE app.drivers");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["1 rue de Test, 44000 Nantes", "12345678900011", "assujetti", "FR12345678901", "EVTC044000001", D]);
    expect(db.calls[0]!.queries[1]!.text).toContain("UPDATE app.vehicles");
  });

  it("aucun véhicule encore : il est créé", async () => {
    db.replies.push([[], []]);
    db.replies.push([[]]);
    await saveBilling(D, ok);
    expect(db.calls[1]!.queries[0]!.text).toContain("INSERT INTO app.vehicles");
  });

  it("sans champs véhicule : la fiche véhicule n'est ni modifiée ni créée", async () => {
    db.replies.push([[]]);
    await saveBilling(D, { address: ok.address, siret: ok.siret, vatRegime: "franchise" });
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]!.queries).toHaveLength(1);
  });

  it("saisie invalide : aucune requête", async () => {
    await expect(saveBilling(D, { ...ok, siret: "12" })).rejects.toBeInstanceOf(BillingInputError);
    expect(db.calls).toHaveLength(0);
  });
});

describe("getBilling", () => {
  it("lit la fiche et le véhicule actif", async () => {
    db.replies.push([[{ billing_address: "1 rue", siret: null, vat_regime: "franchise", vat_number: null, vtc_registry: null }], [{ make: "Peugeot", model: "508", plate: null }]]);
    await expect(getBilling(D)).resolves.toEqual({ address: "1 rue", siret: null, vatRegime: "franchise", vatNumber: null, vtcRegistry: null, make: "Peugeot", model: "508", plate: null, complete: false });
  });
});
