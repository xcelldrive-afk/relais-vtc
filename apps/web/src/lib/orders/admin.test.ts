import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { isZone, readZoneForm, toCents, zoneName } = await import("./admin");
const form = (o: Record<string, string>) => (n: string) => o[n] ?? "";
const ok = { zone: "france", base: "10", km: "2,10", minimum: "25" };

describe("saisie d'un tarif de zone", () => {
  it("lit les montants à la française et refuse le reste", () => {
    expect([toCents("2,10"), toCents("2.1"), toCents(" 25 "), toCents("0")]).toEqual([210, 210, 2500, 0]);
    expect([toCents(""), toCents("deux"), toCents("-3"), toCents("1,234")]).toEqual([null, null, null, null]);
  });
  it("champs facultatifs à zéro, option vide non proposée, option à 0 offerte", () => {
    expect(readZoneForm(form({ ...ok, nightFrom: "20", nightTo: "7", opt_child_seat: "0" }))).toEqual({ zone: "france", base_cents: 1000, per_km_cents: 210, per_min_cents: 0, minimum_cents: 2500, night_pct: 0, night_from: 20, night_to: 7, sunday_pct: 0, van_pct: 0, options: { child_seat: 0 } });
  });
  it.each([
    [{ zone: "dep:999" }, /zone/], [{ base: "" }, /prise en charge/], [{ km: "0" }, /kilomètre/], [{ minimum: "0,50" }, /minimum/], [{ night: "20,5" }, /pourcentages/], [{ sunday: "150" }, /pourcentages/], [{ nightFrom: "7", nightTo: "7" }, /nuit/], [{ opt_pet: "abc" }, /option/],
  ])("refuse %j", (change, message) => {
    expect(readZoneForm(form({ ...ok, nightFrom: "20", nightTo: "7", ...change }))).toMatch(message);
  });
  it("nomme les zones", () => {
    expect([isZone("region:bretagne"), isZone("region:nulle"), isZone("dep:44")]).toEqual([true, false, true]);
    expect([zoneName("france"), zoneName("region:bretagne"), zoneName("dep:44")].join("|")).toMatch(/France entière\|Bretagne\|Loire-Atlantique/);
  });
});
