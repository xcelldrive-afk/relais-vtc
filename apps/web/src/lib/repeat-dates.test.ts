import { describe, expect, it } from "vitest";
import { hear, newDialog } from "@/lib/voice/dialog";
import { repeatDates, weekDay } from "./repeat-dates";

const go = (days: unknown, weeks: unknown, time: unknown = "08:00", source = "2026-12-21T08:00", today = "2026-12-29T10:00") => repeatDates(source, today, { days, weeks, time });
describe("dates d'un trajet répété", () => {
  it("chaque lundi, après aujourd'hui", () => {
    expect(weekDay("2026-12-28T08:00")).toBe(1);
    expect(weekDay("2026-12-27T08:00")).toBe(7);
    expect(go([1], 3)).toEqual(["2027-01-04T08:00", "2027-01-11T08:00", "2027-01-18T08:00"]);
  });
  it("après la course d'origine si elle est à venir, jamais le même jour", () => {
    expect(go([1], 2, "08:00", "2027-01-04T08:00")).toEqual(["2027-01-11T08:00", "2027-01-18T08:00"]);
    expect(go([2], 1)).toEqual(["2027-01-05T08:00"]);
  });
  it("plusieurs jours, douze courses au plus, dans l'ordre", () => {
    expect(go([5, 1, 3], 1)).toEqual(["2026-12-30T08:00", "2027-01-01T08:00", "2027-01-04T08:00"]);
    expect(go([1, 2, 3, 4, 5], 12)).toHaveLength(12);
  });
  it("l'heure affichée ne bouge pas au changement d'heure", () => {
    expect(go([1], 3, "07:30", "2027-03-15T07:30")).toEqual(["2027-03-22T07:30", "2027-03-29T07:30", "2027-04-05T07:30"]);
  });
  it("choix illisible", () => {
    for (const bad of [go([], 2), go([0], 2), go([8], 2), go("1", 2), go([1], 0), go([1], 13), go([1], 1.5), go([1], 2, "8h"), go([1], 2, "24:00")]) expect(bad).toBeNull();
  });
});
describe("« tous les lundis » à la voix", () => {
  const NOW = new Date("2026-12-28T19:00:00Z"), say = (t: string) => hear(newDialog(), t, NOW);
  it.each([
    ["tous les lundis à 8h de la gare de Nantes à La Baule", "Gare de Nantes", "La Baule", "2027-01-04T08:00"],
    ["chaque mardi à 18 heures de Rezé à Clisson", "Rezé", "Clisson", "2026-12-29T18:00"],
    ["de Nantes à l'aéroport tous les jours à 7h", "Nantes", "Aéroport", "2026-12-29T07:00"],
    ["toutes les semaines le jeudi à 9h de Rezé à Nantes", "Rezé", "Nantes", "2026-12-31T09:00"],
    ["tous les soirs à 8h de Rezé à Clisson", "Rezé", "Clisson", "2026-12-29T20:00"],
    ["le soir à huit heures de Rezé à Clisson, toutes les semaines", "Rezé", "Clisson", "2026-12-29T20:00"],
    ["tous les matins à 7h30 de Rezé à Clisson", "Rezé", "Clisson", "2026-12-29T07:30"],
  ])("%s", (text, from, to, at) => { expect(say(text)).toMatchObject({ heard: { from, to }, pickupAt: at, weekly: true }); });
  it("un jour simple ne répète rien", () => { expect(say("lundi à 8h de Rezé à Nantes").weekly).toBe(false); });
});
