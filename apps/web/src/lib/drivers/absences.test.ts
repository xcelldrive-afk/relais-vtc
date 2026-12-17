import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { AbsenceInputError, addAbsence, listAbsences, parseAbsence, removeAbsence } = await import("./absences");

const D = "11111111-1111-1111-1111-111111111111";
const A = "44444444-4444-4444-4444-444444444444";
const now = new Date("2026-12-18T09:00:00Z");

describe("parseAbsence", () => {
  it("jours entiers en heure de Paris, fin incluse", () => {
    expect(parseAbsence({ start: "2026-12-24", end: "2026-12-26", label: " Noël " }, now)).toEqual({
      startsAt: new Date("2026-12-23T23:00:00Z"), endsAt: new Date("2026-12-26T23:00:00Z"), label: "Noël",
    });
  });

  it("un seul jour, sans motif", () => {
    expect(parseAbsence({ start: "2026-12-31", end: "", label: "" }, now)).toEqual({
      startsAt: new Date("2026-12-30T23:00:00Z"), endsAt: new Date("2026-12-31T23:00:00Z"), label: null,
    });
  });

  it("heure d'été : minuit de Paris", () => {
    expect(parseAbsence({ start: "2027-07-14", end: "2027-07-14", label: "" }, now)).toMatchObject({
      startsAt: new Date("2027-07-13T22:00:00Z"), endsAt: new Date("2027-07-14T22:00:00Z"),
    });
  });

  it.each([
    ["start", { start: "24/12/2026", end: "", label: "" }],
    ["end", { start: "2026-12-26", end: "2026-12-24", label: "" }],
    ["end", { start: "2026-12-01", end: "2026-12-10", label: "" }],
    ["end", { start: "2027-01-01", end: "2027-04-15", label: "" }],
    ["label", { start: "2026-12-24", end: "", label: "x".repeat(81) }],
  ])("refus : %s", (field, input) => {
    expect(() => parseAbsence(input, now)).toThrow(expect.objectContaining({ field }));
  });

  it("erreur typée", () => {
    expect(() => parseAbsence({ start: "", end: "", label: "" }, now)).toThrow(AbsenceInputError);
  });
});

describe("listAbsences", () => {
  beforeEach(() => db.reset());
  it("absences en cours et à venir, dernier jour affiché inclus", async () => {
    db.replies.push([[{ id: A, starts_at: "2026-12-23T23:00:00Z", ends_at: "2026-12-26T23:00:00Z", label: "Noël" }]]);
    await expect(listAbsences(D, now)).resolves.toEqual([
      { id: A, startsAt: new Date("2026-12-23T23:00:00Z"), endsAt: new Date("2026-12-26T23:00:00Z"), label: "Noël", firstDay: "2026-12-24", lastDay: "2026-12-26" },
    ]);
    expect(db.calls[0]!.queries[0]!.text).toContain("ends_at >");
    expect(db.calls[0]!.queries[0]!.values).toContain(now.toISOString());
  });
});

describe("addAbsence / removeAbsence", () => {
  beforeEach(() => db.reset());
  it("enregistre pour le chauffeur connecté", async () => {
    await addAbsence(D, { start: "2026-12-24", end: "2026-12-26", label: "Noël" }, now);
    expect(db.calls[0]!.queries[0]!.values).toEqual([D, "2026-12-23T23:00:00.000Z", "2026-12-26T23:00:00.000Z", "Noël"]);
  });

  it("retire : vrai si une ligne est effacée ; identifiant invalide : faux sans requête", async () => {
    db.replies.push([[{ id: A }]]);
    await expect(removeAbsence(D, A)).resolves.toBe(true);
    await expect(removeAbsence(D, "x")).resolves.toBe(false);
    expect(db.calls).toHaveLength(1);
  });
});
