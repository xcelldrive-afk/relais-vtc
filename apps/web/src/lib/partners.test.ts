import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const m = await import("./partners");
const { PartnerInputError, PartnerLinkError } = m;

const D = "11111111-1111-1111-1111-111111111111";
const P = "33333333-3333-3333-3333-333333333333";
const B = "44444444-4444-4444-4444-444444444444";
const ok = { name: " Hôtel  du Port ", kind: "hotel", contactName: "Mme Accueil", phone: "02 40 00 00 00", email: "Accueil@Hotel.fr", commission: "10", notes: "" };

beforeEach(() => db.reset());

describe("parsePartner", () => {
  it("nettoie et convertit", () => {
    expect(m.parsePartner(ok)).toEqual({
      name: "Hôtel du Port", kind: "hotel", contactName: "Mme Accueil", phone: "+33240000000", email: "accueil@hotel.fr", commissionBp: 1000, notes: null,
    });
  });

  it("commission 7,5 % → 750 ; champs facultatifs vides → null", () => {
    expect(m.parsePartner({ name: "Guide Nantes", kind: "guide", commission: "7,5" })).toMatchObject({ commissionBp: 750, phone: null, email: null, contactName: null });
  });

  it.each([
    ["name", { name: "H" }],
    ["kind", { kind: "casino" }],
    ["phone", { phone: "12" }],
    ["email", { email: "pas-un-email" }],
    ["commission", { commission: "4" }],
    ["commission", { commission: "16" }],
    ["commission", { commission: "dix" }],
    ["notes", { notes: "x".repeat(1001) }],
  ])("refus clair : %s", (f, patch) => {
    expect(() => m.parsePartner({ ...ok, ...patch })).toThrow(expect.objectContaining({ field: f }));
  });
});

describe("normalizePartnerCode et partnerLink", () => {
  it.each([
    ["AB12cd34", "ab12cd34"],
    [" ab12cd34 ", "ab12cd34"],
    ["ab12cd3", null],
    ["ab12cd34x", null],
    ["ab12-d34", null],
    [undefined, null],
  ])("%j → %j", (v, expected) => {
    expect(m.normalizePartnerCode(v as string | undefined)).toBe(expected);
  });

  it("lien vers la page du chauffeur avec le code", () => {
    expect(m.partnerLink("https://relais.example/", "xcell-cars", "ab12cd34")).toBe("https://relais.example/xcell-cars?p=ab12cd34");
  });
});

describe("listPartners", () => {
  it("mois de Paris, courses terminées, sous la session du chauffeur ; conversion", async () => {
    db.replies.push([[{ id: P, name: "Hôtel", kind: "hotel", code: "ab12cd34", commission_bp: 1000, active: true, rides: "2", revenue: "14000", commission: "1400" }]]);
    const list = await m.listPartners(D, "2026-12");
    const q = db.calls[0]!.queries[0]!;
    expect(db.calls[0]!.userId).toBe(D);
    expect(q.text).toContain("Europe/Paris");
    expect(q.text).toContain("'completed'");
    expect(q.values).toContain("2026-12-01");
    expect(list).toEqual([{ id: P, name: "Hôtel", kind: "hotel", code: "ab12cd34", commissionBp: 1000, active: true, rides: 2, revenueCents: 14000, commissionCents: 1400 }]);
  });
});

describe("getPartner", () => {
  it("id mal formé : null sans requête", async () => {
    expect(await m.getPartner(D, "x", "2026-12")).toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("fiche, courses du mois et totaux des courses terminées", async () => {
    db.replies.push([
      [{ id: P, name: "Hôtel", kind: "hotel", code: "ab12cd34", commission_bp: 1200, active: true, contact_name: null, phone: null, email: null, notes: null, portal_token: "AbCdEfGhIjKlMnOpQrStUv_-" }],
      [
        { id: B, reference: "RV-1", pickup_at: "2026-12-05T10:00:00Z", status: "completed", total_cents: "7000", partner_commission_bp: 1000, client_name: "Jeanne" },
        { id: "b2", reference: "RV-2", pickup_at: "2026-12-28T10:00:00Z", status: "confirmed", total_cents: "5000", partner_commission_bp: 1000, client_name: null },
      ],
    ]);
    const p = await m.getPartner(D, P, "2026-12");
    expect(p).toMatchObject({ name: "Hôtel", commissionBp: 1200, portalToken: "AbCdEfGhIjKlMnOpQrStUv_-" });
    expect(p!.rides[0]).toMatchObject({ id: B, totalCents: 7000, commissionBp: 1000, commissionCents: 700, completed: true });
    expect(p!.rides[1]).toMatchObject({ completed: false, commissionCents: 500 });
    expect(p!.totals).toEqual({ rides: 1, revenueCents: 7000, commissionCents: 700 });
  });

  it("partenaire d'un autre chauffeur : null", async () => {
    db.replies.push([[], []]);
    expect(await m.getPartner(D, P, "2026-12")).toBeNull();
  });
});

describe("createPartner et updatePartner", () => {
  it("création : identifiant renvoyé", async () => {
    db.replies.push([[{ id: P }]]);
    expect(await m.createPartner(D, ok)).toBe(P);
    expect(db.calls[0]!.queries[0]!.text).toContain("INSERT INTO app.partners");
    expect(db.calls[0]!.queries[0]!.values).toEqual([D, "Hôtel du Port", "hotel", "Mme Accueil", "+33240000000", "accueil@hotel.fr", 1000, null]);
  });

  it("modification et activation ; introuvable → false", async () => {
    db.replies.push([[]]);
    expect(await m.updatePartner(D, P, { ...ok, active: "false" })).toBe(false);
    expect(db.calls[0]!.queries[0]!.values).toContain(false);
    db.replies.push([[{ id: P }]]);
    expect(await m.updatePartner(D, P, { ...ok, active: "true" })).toBe(true);
  });

  it("saisie invalide : aucune requête", async () => {
    await expect(m.createPartner(D, { ...ok, commission: "50" })).rejects.toBeInstanceOf(PartnerInputError);
    expect(db.calls).toHaveLength(0);
  });
});

describe("setBookingPartner", () => {
  it("rattache ou retire, sous la session du détenteur", async () => {
    db.replies.push([[{ id: B }]]);
    await m.setBookingPartner(D, B, P);
    expect(db.calls[0]!.queries[0]!.values).toEqual([P, B, D]);
    db.replies.push([[{ id: B }]]);
    await m.setBookingPartner(D, B, null);
    expect(db.calls[1]!.queries[0]!.values).toEqual([null, B, D]);
  });

  it("erreurs claires : course close, partenaire refusé, course introuvable", async () => {
    db.replies.push(Object.assign(new Error("Course close"), { code: "P0001" }));
    await expect(m.setBookingPartner(D, B, P)).rejects.toMatchObject({ reason: "closed" });
    db.replies.push(Object.assign(new Error("Partenaire"), { code: "42501" }));
    await expect(m.setBookingPartner(D, B, P)).rejects.toMatchObject({ reason: "partner" });
    db.replies.push([[]]);
    await expect(m.setBookingPartner(D, B, P)).rejects.toBeInstanceOf(PartnerLinkError);
    await expect(m.setBookingPartner(D, "x", P)).rejects.toMatchObject({ reason: "not_found" });
  });
});

describe("listPartnerChoices", () => {
  it("partenaires actifs du chauffeur, par nom", async () => {
    db.replies.push([[{ id: P, name: "Hôtel", commission_bp: 1000 }]]);
    expect(await m.listPartnerChoices(D)).toEqual([{ id: P, name: "Hôtel", commissionBp: 1000 }]);
    expect(db.calls[0]!.queries[0]!.text).toContain("active");
  });
});

describe("getPartnerCode et partnerQrSvg", () => {
  it("code et lien public du chauffeur ; id mal formé : null sans requête", async () => {
    expect(await m.getPartnerCode(D, "x")).toBeNull();
    expect(db.calls).toHaveLength(0);
    db.replies.push([[{ code: "ab12cd34", slug: "xcell-cars", name: "Hôtel" }]]);
    expect(await m.getPartnerCode(D, P)).toEqual({ code: "ab12cd34", slug: "xcell-cars", name: "Hôtel" });
    db.replies.push([[]]);
    expect(await m.getPartnerCode(D, P)).toBeNull();
  });

  it("QR code SVG du lien", async () => {
    const svg = await m.partnerQrSvg("https://relais.example/xcell-cars?p=ab12cd34");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("viewBox");
  });
});
