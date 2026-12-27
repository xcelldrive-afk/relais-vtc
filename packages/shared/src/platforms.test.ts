import { describe, expect, it } from "vitest";
import { isRidePlatform, platformLabel, RIDE_PLATFORMS } from "./platforms";

describe("plateformes de courses", () => {
  it("liste les mêmes valeurs que la base (enum app.ride_platform), dans l'ordre", () => {
    expect(RIDE_PLATFORMS.map((p) => p.id)).toEqual([
      "booking_taxi", "transferz", "welcome_pickups", "transfeero", "gettransfer", "mozio", "jayride", "holidaytaxis", "autre",
    ]);
  });
  it("donne un nom lisible", () => {
    expect(platformLabel("booking_taxi")).toBe("Booking.com Taxi");
    expect(platformLabel("welcome_pickups")).toBe("Welcome Pickups");
    expect(platformLabel("autre")).toBe("Autre plateforme");
  });
  it("reconnaît une valeur valide", () => {
    expect(isRidePlatform("mozio")).toBe(true);
    expect(isRidePlatform("uber")).toBe(false);
    expect(isRidePlatform(undefined)).toBe(false);
  });
});
