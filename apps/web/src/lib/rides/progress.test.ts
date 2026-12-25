import { beforeEach, describe, expect, it } from "vitest";
import { vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { advanceRide, cancelRide, confirmRequest, getRideClosing, nextSteps, RideError, takeRideMyself } = await import("./progress");

const D = "11111111-1111-1111-1111-111111111111";
const BK = "22222222-2222-2222-2222-222222222222";

beforeEach(() => db.reset());

describe("nextSteps", () => {
  it("étapes du chauffeur qui roule, dans l'ordre", () => {
    expect(nextSteps("accepted")).toEqual(["en_route"]);
    expect(nextSteps("en_route")).toEqual(["arrived"]);
    expect(nextSteps("arrived")).toEqual(["on_board", "no_show"]);
    expect(nextSteps("on_board")).toEqual(["completed"]);
    expect(nextSteps("completed")).toEqual([]);
    expect(nextSteps("confirmed")).toEqual([]);
  });
});

describe("advanceRide", () => {
  it("passe par app.set_booking_status, sous la session du chauffeur", async () => {
    await advanceRide(D, BK, "en_route");
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.set_booking_status(");
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, "en_route"]);
  });

  it("étape inconnue ou réservée au détenteur : refus sans requête", async () => {
    await expect(advanceRide(D, BK, "cancelled")).rejects.toMatchObject({ reason: "not_allowed" });
    await expect(advanceRide(D, BK, "n'importe")).rejects.toBeInstanceOf(RideError);
    expect(db.calls).toHaveLength(0);
  });

  it("refus de la base (pas le chauffeur qui roule, ou étape hors ordre) : not_allowed", async () => {
    db.replies.push(Object.assign(new Error("Seul le chauffeur qui roule"), { code: "42501" }));
    await expect(advanceRide(D, BK, "arrived")).rejects.toMatchObject({ reason: "not_allowed" });
    db.replies.push(Object.assign(new Error("Passage de statut interdit"), { code: "P0001" }));
    await expect(advanceRide(D, BK, "completed")).rejects.toMatchObject({ reason: "not_allowed" });
  });

  it("refus de règlement serveur : erreur lisible",async()=>{
    db.replies.push(Object.assign(new Error("Règlement requis"),{code:"P0065"}));
    await expect(advanceRide(D,BK,"en_route")).rejects.toMatchObject({reason:"payment_required"});
  });

  it("course introuvable : not_found", async () => {
    db.replies.push(Object.assign(new Error("Course introuvable"), { code: "P0002" }));
    await expect(advanceRide(D, BK, "en_route")).rejects.toMatchObject({ reason: "not_found" });
  });

  it("identifiant invalide : refus sans requête", async () => {
    await expect(advanceRide(D, "x", "en_route")).rejects.toMatchObject({ reason: "not_found" });
    expect(db.calls).toHaveLength(0);
  });
});

describe("takeRideMyself", () => {
  it("offre de partage en cours : refus, la course n'est pas prise", async () => {
    db.replies.push([[{ open: 1 }]]);
    await expect(takeRideMyself(D, BK)).rejects.toMatchObject({ reason: "share_open" });
    expect(db.calls).toHaveLength(1);
  });

  it("sinon : statut « acceptée » au nom du détenteur", async () => {
    db.replies.push([[{ open: 0 }]]);
    await takeRideMyself(D, BK);
    expect(db.calls[1]!.queries[0]!.values).toEqual([BK, "accepted"]);
  });
});

describe("confirmRequest", () => {
  it("demande d'un client : la course passe « confirmée »", async () => {
    await confirmRequest(D, BK);
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, "confirmed"]);
  });
  it("refus de la base (pas le détenteur, ou plus une demande) : not_allowed", async () => {
    db.replies.push(Object.assign(new Error("Passage de statut interdit"), { code: "P0001" }));
    await expect(confirmRequest(D, BK)).rejects.toMatchObject({ reason: "not_allowed" });
  });
});

describe("cancelRide", () => {
  it("retire d'abord l'offre en cours, puis annule, dans la même transaction", async () => {
    await cancelRide(D, BK);
    const q = db.calls[0]!.queries;
    expect(q[0]!.text).toContain("UPDATE app.shares");
    expect(q[1]!.values).toEqual([BK, "cancelled"]);
  });
});

it("client absent avant l'heure du rendez-vous : too_early", async () => {
  db.replies.push(Object.assign(new Error("Client attendu"), { code: "P0086" }));
  await expect(advanceRide(D, BK, "no_show")).rejects.toMatchObject({ reason: "too_early" });
});

describe("getRideClosing", () => {
  it("documents, gain du chauffeur et historique", async () => {
    db.replies.push([
      [{ id: "doc1", title: "Facture de sous-traitance", number: "FA-2026-00001", kind: "facture", amount_cents: "5495", issued_at: "2026-12-19T23:40:00Z", mine: true, test_mode: true }],
      [{ earned: "5495" }],
      [{ to_status: "en_route", at: "2026-12-19T22:40:00Z" }, { to_status: "completed", at: "2026-12-19T23:40:00Z" }],
    ]);
    const c = await getRideClosing(D, BK);
    expect(c.documents).toEqual([
      { id: "doc1", title: "Facture de sous-traitance", number: "FA-2026-00001", kind: "facture", amountCents: 5495, issuedAt: new Date("2026-12-19T23:40:00Z"), mine: true, testMode: true },
    ]);
    expect(c.myEarningsCents).toBe(5495);
    expect(c.events).toEqual([
      { status: "en_route", at: new Date("2026-12-19T22:40:00Z") },
      { status: "completed", at: new Date("2026-12-19T23:40:00Z") },
    ]);
  });

  it("rien au registre : gain null", async () => {
    db.replies.push([[], [{ earned: null }], []]);
    await expect(getRideClosing(D, BK)).resolves.toMatchObject({ documents: [], myEarningsCents: null, events: [] });
  });
});
