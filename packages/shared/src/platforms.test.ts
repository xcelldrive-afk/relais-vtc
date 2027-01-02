import { describe, expect, it } from "vitest";
import { isRidePlatform, platformLabel, RIDE_PLATFORMS } from "./platforms";

describe("plateformes de courses", () => {
  it("liste les mêmes valeurs que la base (enum app.ride_platform), dans l'ordre", () => {
    expect(RIDE_PLATFORMS.map((p) => p.id)).toEqual([
      "booking_taxi", "transferz", "welcome_pickups", "transfeero", "gettransfer", "mozio", "jayride", "holidaytaxis",
      "sixt_ride", "trip_com", "oulvgo", "get_e", "ta_connections", "kiwitaxi", "talixo", "cartrawler", "mytransfers", "city_airport_taxis", "airports_taxi_transfers", "ziptransfers", "suntransfers", "rolzo", "itransfers", "limolane", "airporttaxis", "transferise", "bookvion", "taxiqo", "spatnik", "expatride", "jamtransfer",
      "autre",
    ]);
  });
  it("donne un nom lisible", () => {
    expect(platformLabel("booking_taxi")).toBe("Booking.com Taxi");
    expect(platformLabel("welcome_pickups")).toBe("Welcome Pickups");
    expect(platformLabel("autre")).toBe("Autre plateforme");
    expect(platformLabel("sixt_ride")).toBe("SIXT ride");
    expect(platformLabel("trip_com")).toBe("Trip.com");
    expect(platformLabel("oulvgo")).toBe("Oulvgo");
    expect(platformLabel("get_e")).toBe("Get-E");
    expect(platformLabel("ta_connections")).toBe("TA Connections");
    expect(platformLabel("kiwitaxi")).toBe("KiwiTaxi");
    expect(platformLabel("talixo")).toBe("Talixo");
    expect(platformLabel("cartrawler")).toBe("CarTrawler");
    expect(platformLabel("mytransfers")).toBe("MyTransfers");
    expect(platformLabel("city_airport_taxis")).toBe("City Airport Taxis (WEBY)");
    expect(platformLabel("airports_taxi_transfers")).toBe("Airports Taxi Transfers (WEBY)");
    expect(platformLabel("ziptransfers")).toBe("Ziptransfers");
    expect(platformLabel("suntransfers")).toBe("Suntransfers");
    expect(platformLabel("rolzo")).toBe("Rolzo");
    expect(platformLabel("itransfers")).toBe("iTransfers");
    expect(platformLabel("limolane")).toBe("LimoLane");
    expect(platformLabel("airporttaxis")).toBe("AirportTaxis");
    expect(platformLabel("transferise")).toBe("Transferise");
    expect(platformLabel("bookvion")).toBe("Bookvion");
    expect(platformLabel("taxiqo")).toBe("Taxiqo");
    expect(platformLabel("spatnik")).toBe("Spatnik");
    expect(platformLabel("expatride")).toBe("ExpatRide");
    expect(platformLabel("jamtransfer")).toBe("JamTransfer");
  });
  it("reconnaît une valeur valide", () => {
    expect(isRidePlatform("mozio")).toBe(true);
    for (const id of ["sixt_ride","trip_com","oulvgo","get_e","ta_connections","kiwitaxi","talixo","cartrawler","mytransfers","city_airport_taxis","airports_taxi_transfers","ziptransfers","suntransfers","rolzo","itransfers","limolane","airporttaxis","transferise","bookvion","taxiqo","spatnik","expatride","jamtransfer"]) expect(isRidePlatform(id)).toBe(true);
    expect(isRidePlatform("uber")).toBe(false);
    expect(isRidePlatform(undefined)).toBe(false);
  });
});
