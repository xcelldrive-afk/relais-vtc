import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const getSession = vi.fn();
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession }) }));
const db = createFakeDb();
const download=vi.fn();
vi.mock("@/lib/drivers/documents",()=>({documentDownload:(...a:unknown[])=>download(...a)}));
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { NotSignedInError } = await import("./auth");
const { isAdmin, listDriversForAdmin, NotAdminError, requireAdminId, setDriverStatus } = await import("./admin");

const ADMIN = "11111111-1111-1111-1111-111111111111";
const DRIVER = "22222222-2222-2222-2222-222222222222";
const user = { id: ADMIN, name: "Mehdi", email: "a@b.fr", emailVerified: true };

beforeEach(() => {
  getSession.mockReset();download.mockReset();
  db.reset();
});

describe("requireAdminId", () => {
  it("sans session : NotSignedInError, aucune requête", async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    await expect(requireAdminId()).rejects.toBeInstanceOf(NotSignedInError);
    expect(db.calls).toHaveLength(0);
  });

  it("compte non administrateur : NotAdminError", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    db.replies.push([[{ admin: false }]]);
    await expect(requireAdminId()).rejects.toBeInstanceOf(NotAdminError);
  });

  it("administrateur : son identifiant, vérifié par app.is_admin() avec sa session", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    db.replies.push([[{ admin: true }]]);
    await expect(requireAdminId()).resolves.toBe(ADMIN);
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.is_admin()");
  });
});

describe("isAdmin", () => {
  it("vrai pour un administrateur, vérifié avec sa session", async () => {
    db.replies.push([[{ admin: true }]]);
    await expect(isAdmin(ADMIN)).resolves.toBe(true);
    expect(db.calls[0]!.userId).toBe(ADMIN);
  });

  it("faux pour un chauffeur", async () => {
    db.replies.push([[{ admin: false }]]);
    await expect(isAdmin(DRIVER)).resolves.toBe(false);
  });
});

describe("listDriversForAdmin", () => {
  it("convertit les lignes et filtre par statut", async () => {
    db.replies.push([
      [{ id: DRIVER, display_name: "Ali B.", email: "ali@x.fr", phone: "+33600000000", company_name: "AB VTC", siret: "12345678900011", city: "Nantes", status: "pending", created_at: "2026-12-10T09:00:00Z", slug: "ab-vtc" }],
    ]);
    const list = await listDriversForAdmin(ADMIN, "pending");
    expect(list).toEqual([
      { id: DRIVER, name: "Ali B.", email: "ali@x.fr", phone: "+33600000000", company: "AB VTC", siret: "12345678900011", city: "Nantes", status: "pending", createdAt: new Date("2026-12-10T09:00:00Z"), slug: "ab-vtc" },
    ]);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_list_drivers(");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["pending"]);
  });

  it("filtre inconnu : tous les chauffeurs (NULL)", async () => {
    await listDriversForAdmin(ADMIN, "n'importe quoi");
    expect(db.calls[0]!.queries[0]!.values).toEqual([null]);
  });
});

describe("setDriverStatus", () => {
  it("appelle app.admin_set_driver_status avec la note", async () => {
    await setDriverStatus(ADMIN, DRIVER, "verified", "Carte VTC vue");
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_set_driver_status(");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "verified", "Carte VTC vue"]);
  });

  it("note vide : NULL", async () => {
    await setDriverStatus(ADMIN, DRIVER, "suspended", "  ");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "suspended", null]);
  });

  it("statut inconnu : refus sans requête", async () => {
    await expect(setDriverStatus(ADMIN, DRIVER, "banni")).rejects.toThrow("Statut inconnu");
    expect(db.calls).toHaveLength(0);
  });

  it("identifiant de chauffeur invalide : refus sans requête", async () => {
    await expect(setDriverStatus(ADMIN, "abc", "verified")).rejects.toThrow("Chauffeur inconnu");
    expect(db.calls).toHaveLength(0);
  });
});

const m = await import("./admin");

describe("getAdminOverview", () => {
  it("1er du mois demandé, sous la session de l'administrateur ; conversion", async () => {
    db.replies.push([[{
      drivers_pending: 2, drivers_verified: 5, drivers_suspended: 1, new_drivers: 3, rides: 40, rides_completed: 31, revenue_cents: "245000",
      shared_completed: 7, platform_cents: "2408", public_requests: 12, open_offers: 2, partners_active: 4, partner_rides: 6,
    }]]);
    const o = await m.getAdminOverview(ADMIN, "2026-12");
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_overview(");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["2026-12-01"]);
    expect(o).toMatchObject({ driversPending: 2, revenueCents: 245000, platformCents: 2408, publicRequests: 12, partnerRides: 6 });
  });
});

describe("getAdminTrend", () => {
  it("12 derniers mois en une transaction, du plus ancien au plus récent", async () => {
    db.replies.push(Array.from({ length: 12 }, (_, i) => [{ rides_completed: i, revenue_cents: String(i * 1000), platform_cents: String(i * 10), new_drivers: 1, public_requests: 2 }]));
    const t = await m.getAdminTrend(ADMIN, new Date("2026-12-18T09:00:00Z"));
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]!.queries.map((q) => q.values[0])).toEqual([
      "2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01",
      "2026-07-01", "2026-08-01", "2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01",
    ]);
    expect(t[0]).toEqual({ month: "2026-01", ridesCompleted: 0, revenueCents: 0, platformCents: 0, newDrivers: 1, publicRequests: 2 });
    expect(t[11]).toEqual({ month: "2026-12", ridesCompleted: 11, revenueCents: 11000, platformCents: 110, newDrivers: 1, publicRequests: 2 });
  });
});

describe("reviewDriverDocument",()=>{
 const DOC="33333333-3333-3333-3333-333333333333";
 const key=`documents-chauffeur/${DRIVER}/${DOC}.pdf`;
 const row={storage_key:key,driver_id:DRIVER,status:"submitted"};
 it("vérifie la pièce lisible et transmet le chauffeur et la version exacts à la décision atomique",async()=>{
  db.replies.push([[row]],[[]]);download.mockResolvedValueOnce({bytes:new Uint8Array([1,2]),ext:"pdf"});
  await expect(m.reviewDriverDocument(ADMIN,DRIVER,DOC,true,"")).resolves.toBeUndefined();
  expect(download).toHaveBeenCalledWith(ADMIN,DOC);
  expect(db.calls[0]?.queries[0]?.values).toEqual([DOC,DRIVER]);
  expect(db.calls[1]?.queries[0]?.text).toContain("app.admin_review_driver_document");
  expect(db.calls[1]?.queries[0]?.values).toEqual([DRIVER,DOC,key,true,null]);
 });
 it("une pièce d'un autre chauffeur n'est jamais lue ni validée",async()=>{db.replies.push([[]]);await expect(m.reviewDriverDocument(ADMIN,DRIVER,DOC,true,"")).rejects.toMatchObject({reason:"not_found"});expect(download).not.toHaveBeenCalled();expect(db.calls).toHaveLength(1)});
 it("un fichier illisible ne peut être approuvé",async()=>{db.replies.push([[row]]);download.mockResolvedValueOnce(null);await expect(m.reviewDriverDocument(ADMIN,DRIVER,DOC,true,"")).rejects.toMatchObject({reason:"unavailable"});expect(db.calls).toHaveLength(1)});
 it("un refus motivé ne nécessite pas de fichier lisible",async()=>{db.replies.push([[row]],[[]]);await expect(m.reviewDriverDocument(ADMIN,DRIVER,DOC,false,"illisible")).resolves.toBeUndefined();expect(download).not.toHaveBeenCalled();expect(db.calls[1]?.queries[0]?.values).toEqual([DRIVER,DOC,key,false,"illisible"])});
 it("une décision devenue obsolète est signalée sans fausse réussite",async()=>{db.replies.push([[row]],Object.assign(new Error("privé"),{code:"40001"}));download.mockResolvedValueOnce({bytes:new Uint8Array([1]),ext:"pdf"});await expect(m.reviewDriverDocument(ADMIN,DRIVER,DOC,true,"")).rejects.toMatchObject({reason:"stale"})});
});
describe("reviewDocument", () => {
  it("valide ou refuse par la fonction de la base", async () => {
    await m.reviewDocument(ADMIN, DRIVER, true, "");
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_review_document(");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, true, null]);
  });

  it("refus sans motif : erreur sans requête ; motif trop long refusé", async () => {
    await expect(m.reviewDocument(ADMIN, DRIVER, false, "  ")).rejects.toMatchObject({ reason: "note" });
    await expect(m.reviewDocument(ADMIN, DRIVER, false, "x".repeat(301))).rejects.toMatchObject({ reason: "note" });
    expect(db.calls).toHaveLength(0);
  });

  it("pièce introuvable : not_found", async () => {
    db.replies.push(Object.assign(new Error("x"), { code: "P0002" }));
    await expect(m.reviewDocument(ADMIN, DRIVER, true, "")).rejects.toMatchObject({ reason: "not_found" });
  });
});

describe("listRecentReviews / hideReview", () => {
  it("derniers avis du réseau avec le chauffeur", async () => {
    db.replies.push([[{ id: "r1", rating: 1, comment: "x", display_name: null, created_at: "2026-12-10T10:00:00Z", reference: "RV-1", company_name: "Wmn-VTC", hidden_at: null, hidden_reason: null }]]);
    await expect(m.listRecentReviews(ADMIN)).resolves.toEqual([
      { id: "r1", rating: 1, comment: "x", name: null, createdAt: new Date("2026-12-10T10:00:00Z"), reference: "RV-1", driver: "Wmn-VTC", hidden: null },
    ]);
  });

  it("masque avec motif ; sans motif : refus sans requête", async () => {
    await m.hideReview(ADMIN, DRIVER, "Propos injurieux");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "Propos injurieux"]);
    await expect(m.hideReview(ADMIN, DRIVER, " ")).rejects.toMatchObject({ reason: "note" });
    expect(db.calls).toHaveLength(1);
  });
});

describe("setDriverSlug", () => {
  it("nouveau lien renvoyé par la base", async () => {
    db.replies.push([[{ slug: "xcell-nantes" }]]);
    await expect(m.setDriverSlug(ADMIN, DRIVER, " XCELL-Nantes ")).resolves.toBe("xcell-nantes");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "XCELL-Nantes"]);
  });

  it.each([
    ["22023", "invalid"],
    ["23514", "reserved"],
    ["23505", "taken"],
    ["P0002", "not_found"],
  ])("erreur base %s → %s", async (code, reason) => {
    db.replies.push(Object.assign(new Error("x"), { code }));
    await expect(m.setDriverSlug(ADMIN, DRIVER, "un-lien")).rejects.toMatchObject({ reason });
  });

  it("chauffeur mal formé ou lien vide : refus sans requête", async () => {
    await expect(m.setDriverSlug(ADMIN, "x", "un-lien")).rejects.toMatchObject({ reason: "not_found" });
    await expect(m.setDriverSlug(ADMIN, DRIVER, "  ")).rejects.toMatchObject({ reason: "invalid" });
    expect(db.calls).toHaveLength(0);
  });
});
