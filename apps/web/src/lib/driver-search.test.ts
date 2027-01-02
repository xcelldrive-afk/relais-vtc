import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { cleanQuery, findPages, phoneDigits, searchDriver, searchWords } = await import("./driver-search");
const D = "11111111-1111-4111-8111-111111111111";
beforeEach(() => db.reset());

describe("recherche du chauffeur", () => {
  it("mots sans accent ni majuscule ; % et _ sont du texte", () => {
    expect(searchWords("Hôtel  Océan")).toEqual(["%hotel%", "%ocean%"]);
    expect(searchWords("L’aéroport d'Orly")).toEqual(["%aeroport%", "%orly%"]);
    expect(searchWords("100%_")).toEqual(["%100\\%\\_%"]);
  });
  it("numéro de téléphone : indicatif et zéro de tête ignorés", () => {
    expect(phoneDigits("06 12 34 56 78")).toBe("%612345678%");
    expect(phoneDigits("+33 6 12.34")).toBe("%61234%");
    expect(phoneDigits("0612")).toBeNull();
    expect(phoneDigits("RV-2612-000042")).toBeNull();
  });
  it("pages de l'appli trouvées par leur nom", () => {
    expect(findPages("depenses").map((p) => p.href)).toContain("/espace/chiffres/depenses");
    expect(findPages("a")).toEqual([]);
  });
  it("trop court ou absent : aucune requête", async () => {
    expect((await searchDriver(D, " a ")).rides).toEqual([]);
    expect(cleanQuery(["a", "b"])).toBe("");
    expect(db.calls).toHaveLength(0);
  });
  it("résultats bornés à 10, le surplus est annoncé ; prix net pour la course d'un collègue", async () => {
    const ride = { id: "r", reference: "RV-1", pickup_at: "2026-12-01T10:00:00Z", pickup_address: "A", dropoff_address: "B", status: "completed", total_cents: 5000, client_name: null, is_owner: false, share_commission_bp: 1000 };
    db.replies.push([Array.from({ length: 11 }, () => ride), [{ id: "c", full_name: "Paul", company: null, phone: null }], [{ id: "f", kind: "facture", title: null, number: "F-1", issued_at: null, who: "Paul", free: true }]]);
    const r = await searchDriver(D, "paul");
    expect(db.calls[0]!.userId).toBe(D);
    expect(r.rides).toHaveLength(10);
    expect(r.more).toEqual({ rides: true, clients: false, documents: false });
    expect(r.rides[0]!.totalCents).toBeLessThan(5000);
    expect(r.documents[0]!.href).toBe("/espace/documents/libre/f");
  });
});
