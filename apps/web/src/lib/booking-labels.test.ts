import { describe, expect, it } from "vitest";
import { dayLabel, timeLabel } from "./booking-labels";

const now = new Date("2026-12-16T22:30:00Z"); // 23:30 à Paris

describe("dayLabel", () => {
  it("aujourd'hui en heure de Paris", () => expect(dayLabel(new Date("2026-12-16T22:50:00Z"), now)).toBe("Aujourd'hui"));
  it("demain : après minuit à Paris", () => expect(dayLabel(new Date("2026-12-16T23:30:00Z"), now)).toBe("Demain"));
  it("plus tard : jour en toutes lettres", () => expect(dayLabel(new Date("2026-12-18T05:00:00Z"), now)).toBe("vendredi 18 décembre"));
  it("heure", () => expect(timeLabel(new Date("2026-12-18T05:00:00Z"))).toBe("06:00"));
});
