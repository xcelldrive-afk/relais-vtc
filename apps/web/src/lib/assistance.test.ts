import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { addCompany, AssistanceError, createMission, listCompanies, listMissions, markMissionPaid, missionPayState } = await import("./assistance");

const A = "11111111-1111-1111-1111-111111111111";
const CO = "22222222-2222-2222-2222-222222222222";
const BK = "33333333-3333-3333-3333-333333333333";
const now = new Date("2026-12-18T10:00:00Z");

beforeEach(() => db.reset());

describe("listCompanies / addCompany", () => {
  it("liste les assisteurs", async () => {
    db.replies.push([[{ id: CO, name: "Assisteur Fictif", payment_days: 45, margin_bp: 1500, accepted_fees: "Attente", contact_email: null, notes: null, active: true }]]);
    await expect(listCompanies(A)).resolves.toEqual([
      { id: CO, name: "Assisteur Fictif", paymentDays: 45, marginBp: 1500, acceptedFees: "Attente", contactEmail: null, notes: null, active: true },
    ]);
  });
  it("ajoute un assisteur, marge en %, champs vides en null", async () => {
    db.replies.push([[{ id: CO }]]);
    await expect(addCompany(A, { name: " Assisteur Fictif ", paymentDays: "45", marginPct: "15", acceptedFees: "", contactEmail: "", notes: "" })).resolves.toBe(CO);
    expect(db.calls[0]!.queries[0]!.values).toEqual(["Assisteur Fictif", 45, 1500, null, null, null]);
  });
  it.each([
    [{ name: "X", paymentDays: "45", marginPct: "15" }, "name"],
    [{ name: "Assisteur", paymentDays: "200", marginPct: "15" }, "paymentDays"],
    [{ name: "Assisteur", paymentDays: "45", marginPct: "30" }, "marginPct"],
    [{ name: "Assisteur", paymentDays: "45", marginPct: "15", contactEmail: "pas-un-mail" }, "contactEmail"],
  ])("refuse %j", async (input, field) => {
    await expect(addCompany(A, input)).rejects.toMatchObject({ field });
    expect(db.calls).toHaveLength(0);
  });
  it("nom déjà pris", async () => {
    db.replies.push(Object.assign(new Error("dup"), { code: "23505" }));
    await expect(addCompany(A, { name: "Assisteur", paymentDays: "45", marginPct: "15" })).rejects.toMatchObject({ field: "duplicate" });
  });
});

describe("createMission", () => {
  const input = {
    companyId: CO, fileNumber: " DOS-123 ", beneficiaryName: "M. Bénéficiaire", beneficiaryPhone: "06 00 00 00 02",
    pickup: { label: "Garage", lon: -1.55, lat: 47.2 }, dropoff: { label: "Gare", lon: -1.54, lat: 47.21 },
    pickupAt: "2026-12-18T14:00", passengers: 1, amountCents: 8000, notes: "Véhicule en panne",
  };
  it("envoie la mission à la base avec l'heure de Paris et le téléphone normalisé", async () => {
    db.replies.push([[{ booking_id: BK, reference: "RV-1" }]]);
    await expect(createMission(A, input, now)).resolves.toEqual({ bookingId: BK, reference: "RV-1" });
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("app.admin_create_mission(");
    const p = JSON.parse(q.values[0] as string);
    expect(p).toMatchObject({ companyId: CO, fileNumber: "DOS-123", beneficiaryPhone: "+33600000002", pickupAt: "2026-12-18T13:00:00.000Z", amountCents: 8000, pickupLon: -1.55 });
  });
  it("dossier déjà saisi / assisteur introuvable / heure passée", async () => {
    db.replies.push(Object.assign(new Error("dup"), { code: "23505" }));
    await expect(createMission(A, input, now)).rejects.toMatchObject({ field: "duplicate" });
    db.replies.push(Object.assign(new Error("x"), { code: "P0002" }));
    await expect(createMission(A, input, now)).rejects.toMatchObject({ field: "companyId" });
    await expect(createMission(A, { ...input, pickupAt: "2026-12-18T08:00" }, now)).rejects.toMatchObject({ field: "pickupAt" });
  });
  it("administrateur sans compte chauffeur vérifié : refus clair", async () => {
    db.replies.push(Object.assign(new Error("x"), { code: "42501" }));
    await expect(createMission(A, input, now)).rejects.toMatchObject({ field: "not_driver" });
  });
  it("champs obligatoires", async () => {
    await expect(createMission(A, { ...input, fileNumber: " " }, now)).rejects.toBeInstanceOf(AssistanceError);
    await expect(createMission(A, { ...input, amountCents: 0 }, now)).rejects.toMatchObject({ field: "amountCents" });
    expect(db.calls).toHaveLength(0);
  });
});

describe("listMissions / missionPayState", () => {
  it("lit les missions avec échéance et paiement", async () => {
    db.replies.push([[{
      booking_id: BK, reference: "RV-1", company_name: "Assisteur Fictif", file_number: "DOS-123", pickup_at: "2026-12-10T09:00:00Z",
      pickup_address: "Garage", dropoff_address: "Gare", status: "completed", total_cents: "8000", driver_company: "Société B",
      completed_at: "2026-12-10T10:00:00Z", due_on: "2027-01-24", paid_on: null,
    }]]);
    const [m] = await listMissions(A);
    expect(m).toMatchObject({ bookingId: BK, company: "Assisteur Fictif", fileNumber: "DOS-123", totalCents: 8000, driver: "Société B", dueOn: "2027-01-24", paidOn: null });
  });
  it("état du paiement", () => {
    expect(missionPayState({ status: "confirmed", dueOn: null, paidOn: null }, now)).toBe("à faire");
    expect(missionPayState({ status: "completed", dueOn: "2027-01-24", paidOn: null }, now)).toBe("en attente");
    expect(missionPayState({ status: "completed", dueOn: "2026-12-01", paidOn: null }, now)).toBe("en retard");
    expect(missionPayState({ status: "completed", dueOn: "2026-12-01", paidOn: "2026-12-05" }, now)).toBe("payée");
    expect(missionPayState({ status: "cancelled", dueOn: null, paidOn: null }, now)).toBe("annulée");
  });
});

describe("markMissionPaid", () => {
  it("note la date ; mission pas terminée : refus clair", async () => {
    db.replies.push([[]]);
    await markMissionPaid(A, BK, "2026-12-17", now);
    expect(db.calls[0]!.queries[0]!.values).toEqual([BK, "2026-12-17"]);
    db.replies.push(Object.assign(new Error("x"), { code: "P0001" }));
    await expect(markMissionPaid(A, BK, "2026-12-17", now)).rejects.toMatchObject({ field: "not_completed" });
  });
  it("date future ou illisible refusée sans requête", async () => {
    db.reset();
    await expect(markMissionPaid(A, BK, "2026-12-25", now)).rejects.toMatchObject({ field: "paidOn" });
    await expect(markMissionPaid(A, BK, "hier", now)).rejects.toMatchObject({ field: "paidOn" });
    expect(db.calls).toHaveLength(0);
  });
});
