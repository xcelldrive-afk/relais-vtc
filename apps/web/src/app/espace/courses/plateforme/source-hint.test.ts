import {describe,expect,it} from "vitest";
import {detectPlatformHint} from "./source-hint";
describe("indice de plateforme depuis le texte collé",()=>{
 it.each([
  ["City Airport Taxis (WEBY)\nBooking reference: ABC","city_airport_taxis"],
  ["Platform: Airports Taxi Transfers\nReference ABC","airports_taxi_transfers"],
  [" WEBY\nPlateforme de réservation : City Airport Taxis ","city_airport_taxis"],
  ["Booking platform: https://www.airportstaxitransfers.com/","airports_taxi_transfers"],
  ["Booking source: city-airport-taxis.com","city_airport_taxis"],
  ["Plateforme: SIXT ride\nGare Nantes vers aéroport","sixt_ride"],
  ["  TRIP.COM  \r\nBooking ID 732","trip_com"],
  ["Booking source: suntransfers.com","suntransfers"],
 ] as const)("reconnaît seulement une marque ou source précise %s",(text,platform)=>{
  expect(detectPlatformHint(text)).toEqual({kind:"suggested",platform});
 });
 it.each([
  "Booking source: WEBY","WEBY Ltd","Platform: WEBY-LTD.CO.UK",
  "City Airport Taxis\nAirports Taxi Transfers",
  "Platform: Trip.com\nBooking source: SIXT ride",
  "Platform: City Airport Taxis\nBooking source: Unknown provider",
 ])("ne tranche pas une source ambiguë %s",text=>expect(detectPlatformHint(text)).toEqual({kind:"ambiguous"}));
 it.each([
  undefined,null,"","Platform: autre","Platform: city-airport-taxis.com.fake",
  "Merci de prévoir un taxi, je réserve parfois via SIXT ride.",
  "Pickup: City Airport Taxis Office","Client: Trip.com",
  "Booking source: https://airportstaxitransfers.com@example.org/",
  "a".repeat(4001)+"\nSIXT ride",
 ])("ignore les mentions non explicites, faux domaines ou texte non disponible",text=>expect(detectPlatformHint(text)).toEqual({kind:"none"}));
 it("deux mentions de la même marque ne sont pas un conflit",()=>{
  expect(detectPlatformHint("City Airport Taxis\nBooking platform: https://city-airport-taxis.com")).toEqual({kind:"suggested",platform:"city_airport_taxis"});
 });
});
