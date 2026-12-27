import { expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const { canDrive, drivingScreen } = await import("./driving");
it("une seule action par étape, dans l'ordre de la base", () => {
  expect(["accepted", "en_route", "arrived", "on_board"].map((s) => drivingScreen(s)?.step)).toEqual(["en_route", "arrived", "on_board", "completed"]);
});
it("le geste de glisser est réservé à la fin de course, qui crée les factures", () => {
  expect(drivingScreen("on_board")).toMatchObject({ slide: true, toDropoff: true });
  expect(drivingScreen("en_route")).toMatchObject({ slide: false, toDropoff: false });
});
it("rien à conduire avant l'acceptation ni après la fin", () => { for (const s of ["draft", "confirmed", "completed", "cancelled"]) { expect(canDrive(s)).toBe(false); expect(drivingScreen(s)).toBeNull(); } });
