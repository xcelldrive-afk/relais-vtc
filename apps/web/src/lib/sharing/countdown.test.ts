import { expect, it } from "vitest";
import { countdown } from "./countdown";
it("affiche heures, minutes et secondes", () => {
  expect(countdown(7_500_000, 0).label).toBe("2 h 05");
  expect(countdown(65_000, 0)).toMatchObject({ label: "1:05", soon: true, over: false });
});
it("expirée à zéro", () => { expect(countdown(1000, 1000)).toMatchObject({ over: true, share: 0 }); expect(countdown(0, 5000).over).toBe(true); });
it("anneau plein au-delà de 30 minutes, à moitié à 15", () => { expect(countdown(3_600_000, 0).share).toBe(1); expect(countdown(900_000, 0).share).toBe(0.5); });
