import { describe, expect, it, vi } from "vitest";

const db = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => db, withUser: vi.fn() }));
const { bookedTooLate, buildOrderFormPdf, getPublicOrderForm, missingMentions, ORDER_FORM_LAW, orderFormRows, orderPaper, readOrderForm } = await import("./order-form");

const seller = { name: "Société Fictive", address: "1 rue Exemple, 44000 Nantes", siret: "12345678900011", vatRegime: "assujetti", vatNumber: null, vtcRegistry: "EVTC000000001", legalForm: "SASU", ownerName: null, capital: "1 000 €", rcs: null, phone: null, email: null, website: null, iban: null, footer: null };
const raw = { reference: "RV-2612-000001", seller, sellerPhone: "+33600000001", sellerEmail: null, driver: "Chauffeur Fictif", client: "Client Fictif", phone: "+33600000002", bookedAt: "2026-12-28T09:05:00Z", pickupAt: "2026-12-29T17:30:00Z",
  pickup: "3 rue du Départ, Nantes", dropoff: "Aéroport", passengers: 2, luggage: 1, vehicle: "Marque Modèle", plate: "AA-000-AA", totalCents: 6000, logo: null, logoType: null } as unknown as Parameters<typeof readOrderForm>[0];
const form = (o: object = {}) => readOrderForm({ ...raw!, ...o })!;

describe("bon de commande", () => {
  it("porte les sept mentions de l'arrêté, à l'heure de Paris", () => {
    const r = orderFormRows(form()), all = [...r.exploitant, ...r.client, ...r.course].map(([, v]) => v);
    for (const v of ["Société Fictive", "1 rue Exemple, 44000 Nantes", "+33600000001", "EVTC000000001", "12345678900011", "Client Fictif", "+33600000002", "28/12/2026 à 10:05", "29/12/2026 à 18:30", "3 rue du Départ, Nantes"]) expect(all).toContain(v);
    expect(missingMentions(form())).toEqual([]);
    expect(orderPaper(form())).toMatchObject({ title: "Bon de commande", number: "RV-2612-000001", warning: null, mentions: [ORDER_FORM_LAW] });
  });
  it("dit ce qui manque, sans rien inventer", () => {
    const f = form({ seller: { ...seller, vtcRegistry: null, siret: null }, phone: null });
    expect(missingMentions(f)).toEqual(["registry", "siret", "clientPhone"]);
    expect(orderPaper(f).warning).toContain("INCOMPLET");
    expect(orderPaper(f).client.lines).toEqual(["Client Fictif", "Tél. à compléter"]);
  });
  it("une course enregistrée après le départ ne prouve rien", () => {
    expect(bookedTooLate(form())).toBe(false);
    const late = form({ bookedAt: "2026-12-29T17:31:00Z" });
    expect(bookedTooLate(late)).toBe(true);
    expect(orderPaper(late).warning).toContain("APRÈS LE DÉPART");
  });
  it("le collègue ne voit pas le prix du client", () => {
    expect(orderFormRows(form({ totalCents: null })).course.map(([k]) => k)).not.toContain("Prix convenu, TTC");
  });
  it("PDF lisible, et lien invalide refusé sans interroger la base", async () => {
    expect(new TextDecoder().decode((await buildOrderFormPdf(form())).slice(0, 5))).toBe("%PDF-");
    expect(await getPublicOrderForm("court")).toBeNull();
    expect(db).not.toHaveBeenCalled();
  });
});
