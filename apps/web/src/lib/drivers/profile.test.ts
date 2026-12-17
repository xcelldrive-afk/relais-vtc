import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getProfile, parseProfile, ProfileEditError, saveProfile } = await import("./profile");

const D = "11111111-1111-1111-1111-111111111111";
const ok = { companyName: "  XCELL   Cars ", city: "Nantes", phone: "06 12 34 56 78", commission: "10", gbpUrl: "" };

beforeEach(() => db.reset());

describe("parseProfile", () => {
  it("nettoie et convertit", () => {
    expect(parseProfile(ok)).toEqual({ companyName: "XCELL Cars", city: "Nantes", phone: "+33612345678", commissionBp: 1000, gbpUrl: null, listed: false });
    expect(parseProfile({ ...ok, listed: "on" }).listed).toBe(true);
  });

  it("commission décimale avec virgule : 12,5 % → 1250", () => {
    expect(parseProfile({ ...ok, commission: "12,5" }).commissionBp).toBe(1250);
  });

  it.each([
    "https://g.page/r/abc123",
    "https://maps.app.goo.gl/AbCd",
    "https://www.google.com/maps/place/XCELL",
    "https://business.google.com/n/123",
  ])("fiche Google acceptée : %s", (url) => {
    expect(parseProfile({ ...ok, gbpUrl: url }).gbpUrl).toBe(url);
  });

  it.each([
    ["companyName", { companyName: "X" }],
    ["city", { city: "" }],
    ["phone", { phone: "12" }],
    ["commission", { commission: "25" }],
    ["commission", { commission: "4" }],
    ["commission", { commission: "dix" }],
    ["gbpUrl", { gbpUrl: "http://g.page/r/abc" }],
    ["gbpUrl", { gbpUrl: "https://evil.example/?google.com" }],
    ["gbpUrl", { gbpUrl: "https://google.com.evil.example/maps" }],
    ["gbpUrl", { gbpUrl: "pas une adresse" }],
  ])("refus clair : %s", (f, patch) => {
    expect(() => parseProfile({ ...ok, ...patch })).toThrow(expect.objectContaining({ field: f }));
  });

  it("téléphone vide : null", () => {
    expect(parseProfile({ ...ok, phone: "" }).phone).toBeNull();
  });
});

describe("saveProfile", () => {
  it("met à jour la fiche et le téléphone sous la session du chauffeur", async () => {
    await saveProfile(D, ok);
    const [drivers, profiles] = db.calls[0]!.queries;
    expect(db.calls[0]!.userId).toBe(D);
    expect(drivers!.text).toContain("UPDATE app.drivers");
    expect(drivers!.values).toEqual(["XCELL Cars", "Nantes", 1000, null, false, D]);
    expect(profiles!.text).toContain("UPDATE app.profiles");
    expect(profiles!.values).toEqual(["+33612345678", D]);
  });

  it("saisie invalide : aucune requête", async () => {
    await expect(saveProfile(D, { ...ok, commission: "30" })).rejects.toBeInstanceOf(ProfileEditError);
    expect(db.calls).toHaveLength(0);
  });
});

describe("getProfile", () => {
  it("lit la fiche, le lien public et le téléphone", async () => {
    db.replies.push([[{ company_name: "XCELL", city: "Nantes", slug: "xcell-cars", default_share_commission_bp: 1250, gbp_url: null, phone: "+33612345678", listed: true }]]);
    expect(await getProfile(D)).toEqual({ companyName: "XCELL", city: "Nantes", slug: "xcell-cars", commission: "12,5", gbpUrl: null, phone: "+33612345678", listed: true });
  });
});
