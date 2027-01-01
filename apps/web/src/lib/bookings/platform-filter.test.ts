import { describe, expect, it } from "vitest";
import { RIDE_PLATFORMS } from "@relais/shared";
import { parsePlatformFilter } from "./platform-filter";
import { bookingQueueHref } from "./queue";

describe("filtre plateforme", () => {
 it("conserve tous les opérateurs et accepte explicitement toutes les courses", () => {
  expect(parsePlatformFilter(undefined)).toBe("all");
  expect(parsePlatformFilter("all")).toBe("all");
  expect(parsePlatformFilter("platforms")).toBe("platforms");
  for (const p of RIDE_PLATFORMS) expect(parsePlatformFilter(p.id)).toBe(p.id);
 });
 it("rejette un filtre ambigu ou inconnu au lieu d'élargir la vue", () => {
  for (const v of ["", "SIXT", ["sixt_ride", "trip_com"], ["sixt_ride"], null, 3]) expect(parsePlatformFilter(v)).toBe("invalid");
 });
 it("préserve plateforme, recherche et pagination dans les liens", () => {
  const href=bookingQueueHref as (view:"passees",queue:"tout",q:string,page:number,platform:"sixt_ride")=>string;
  expect(href("passees","tout","NTE 123",2,"sixt_ride")).toBe("/espace/courses?vue=passees&q=NTE+123&page=2&plateforme=sixt_ride");
 });
});
