import { describe, expect, it } from "vitest";
import { signFontVw, welcomeSign } from "./welcome-sign";

describe("welcomeSign", () => {
  it("nom du passager en grand, société du chauffeur en dessous", () => {
    expect(welcomeSign({ passengerName: "  Sophie  Leroy ", clientName: "ACME", company: "XCELL Cars" })).toEqual({ name: "Sophie Leroy", caption: "XCELL Cars" });
  });
  it("sans passager : le client", () => {
    expect(welcomeSign({ passengerName: null, clientName: "Jean Martin", company: "XCELL Cars" })).toEqual({ name: "Jean Martin", caption: "XCELL Cars" });
  });
  it("course de plateforme : le nom de la plateforme en dessous", () => {
    expect(welcomeSign({ passengerName: "John Smith", clientName: null, company: "XCELL Cars", platform: "welcome_pickups" })).toEqual({ name: "John Smith", caption: "Welcome Pickups" });
  });
  it("sans aucun nom : pas de pancarte", () => {
    expect(welcomeSign({ passengerName: " ", clientName: null, company: "XCELL Cars" })).toBeNull();
  });
  it("société vide : pas de légende", () => {
    expect(welcomeSign({ passengerName: "Ana", clientName: null, company: null })).toEqual({ name: "Ana", caption: null });
  });
});

describe("signFontVw", () => {
  it("plus le nom est long, plus la police est petite, dans des bornes lisibles", () => {
    expect(signFontVw("Ana")).toBe(22);
    expect(signFontVw("Sophie Leroy")).toBeLessThan(signFontVw("Ana"));
    expect(signFontVw("Maximilien de Saint-Exupéry-Lafontaine")).toBe(6);
  });
});
