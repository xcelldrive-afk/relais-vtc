import { describe, expect, it } from "vitest";
import { agendaConflict, proposedSlot, type AgendaBlock } from "./availability";

const time = (hhmm: string) => new Date(`2026-12-21T${hhmm}:00Z`).getTime();
const block = (start: string, end: string, kind: AgendaBlock["kind"] = "course") => ({ start: time(start), end: time(end), kind });
const proposal = () => proposedSlot(new Date(time("09:00")), 1800, 300);

describe("contrôle du planning de prise en charge", () => {
  it("réserve le temps d'approche et la marge après la course", () => {
    expect(proposal()).toEqual({ start: time("08:55"), end: time("09:45") });
  });

  it("réserve 45 minutes par défaut plus le battement et traverse minuit", () => {
    const start = new Date("2026-12-31T23:40:00Z");
    expect(proposedSlot(start, null)).toEqual({ start: +start, end: +new Date("2027-01-01T00:40:00Z") });
  });

  it("n'écarte pas un chauffeur libre exactement aux bornes", () => {
    expect(agendaConflict(proposal(), [block("08:00", "08:55"), block("09:45", "10:00")])).toBeNull();
  });

  it("détecte une course qui gêne l'approche ou l'enchaînement suivant", () => {
    expect(agendaConflict(proposal(), [block("08:30", "08:56")])).toBe("course");
    expect(agendaConflict(proposal(), [block("09:44", "10:00")])).toBe("course");
  });

  it("détecte l'absence quand elle commence pendant le trajet et la priorise en cas de double conflit", () => {
    expect(agendaConflict(proposal(), [block("09:00", "09:05"), block("09:15", "10:00", "absence")])).toBe("absence");
  });

  it("n'affiche pas à tort un planning libre si les heures sont invalides", () => {
    expect(proposedSlot(new Date(NaN), 1800)).toBeNull();
    expect(proposedSlot(new Date(time("09:00")), -1)).toBeNull();
    expect(proposedSlot(new Date(time("09:00")), 1800, -1)).toBeNull();
    expect(agendaConflict(proposal(), [{ start: 5, end: 4, kind: "course" }])).toBe("inconnu");
  });
});
