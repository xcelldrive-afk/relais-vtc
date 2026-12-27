import { describe, expect, it } from "vitest";
import { childSeatCandidates, normalizePhone, suggestVehicle } from "./intake-rules";

describe("childSeatCandidates", () => {
  it("bébé de moins d'un an", () => expect(childSeatCandidates(0)).toEqual(["baby_seat"]));
  it("2 ans", () => expect(childSeatCandidates(2)).toEqual(["child_seat"]));
  it("4 ans : au choix du chauffeur", () => expect(childSeatCandidates(4)).toEqual(["child_seat", "booster"]));
  it("7 ans", () => expect(childSeatCandidates(7)).toEqual(["booster"]));
  it("11 ans et plus : rien", () => expect(childSeatCandidates(11)).toEqual([]));
});

describe("suggestVehicle", () => {
  it("3 passagers, 2 valises : berline", () => expect(suggestVehicle(3, 2)).toBe("berline"));
  it("3 passagers, 4 valises : van", () => expect(suggestVehicle(3, 4)).toBe("van"));
  it("5 passagers : van", () => expect(suggestVehicle(5, 0)).toBe("van"));
  it("inconnu : berline", () => expect(suggestVehicle(null, null)).toBe("berline"));
});

describe("normalizePhone", () => {
  it("06 français", () => expect(normalizePhone("06 12 34 56 78")).toBe("+33612345678"));
  it("0033", () => expect(normalizePhone("0033 6 12 34 56 78")).toBe("+33612345678"));
  it("étranger", () => expect(normalizePhone("+44 7700 900123")).toBe("+447700900123"));
  it("illisible", () => expect(normalizePhone("12 34")).toBeNull());
});
