import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { BookingProgress, BookingRouteSummary, RouteAddressFields, swapPlaces } from "./reservation-journey";
const airport={label:"Aéroport Nantes Atlantique",lon:-1.6,lat:47.15,kind:"poi" as const};
const station={label:"Gare de Nantes",lon:-1.54,lat:47.21,kind:"poi" as const};
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
describe("réservation guidée",()=>{
  it("affiche l'étape exacte sans annoncer une réservation confirmée",()=>{
    const html=renderToStaticMarkup(createElement(BookingProgress,{review:true}));
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Vérification");
    expect(html).toContain("Envoi de la demande");
    expect(html).not.toContain("Course confirmée");
  });
  it("récapitule départ et arrivée séparément et le chauffeur réseau à confirmer",()=>{
    const html=renderToStaticMarkup(createElement(BookingRouteSummary,{from:airport.label,to:station.label,pickupAt:"2026-12-24T11:30",passengers:2,luggage:1,vehicle:"Tesla Model Y",seats:4,network:"network"}));
    expect(html).toContain("Départ");
    expect(html).toContain("Arrivée");
    expect(html).toContain(airport.label);
    expect(html).toContain(station.label);
    expect(html).toContain("Autre chauffeur du réseau");
    expect(html).toContain("Prix et chauffeur à confirmer");
    expect(html).not.toContain("Véhicule attribué");
  });
  it("inverse uniquement deux lieux sélectionnés, coordonnées complètes incluses",()=>{
    expect(swapPlaces(airport,station)).toEqual({from:station,to:airport});
    expect(swapPlaces(null,station)).toBeNull();
    expect(swapPlaces(airport,null)).toBeNull();
  });
  it("le bouton d'inversion reste désactivé si une adresse n'est pas sélectionnée",()=>{
    const html=renderToStaticMarkup(createElement(RouteAddressFields,{from:airport,to:null,onFrom:()=>{},onTo:()=>{},onSwap:()=>{},revision:0,disabled:false}));
    expect(html).toContain("Inverser le départ et l’arrivée");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>/);
  });
});

describe("trajet repris : adresses à confirmer",()=>{
  it("préremplit les textes sans inventer des coordonnées et garde l’inversion désactivée",()=>{
    const html=renderToStaticMarkup(createElement(RouteAddressFields,{from:null,to:null,onFrom:()=>{},onTo:()=>{},onSwap:()=>{},revision:0,disabled:false,initialFromText:station.label,initialToText:airport.label}));
    expect(html).toContain('value="Gare de Nantes"');
    expect(html).toContain('value="Aéroport Nantes Atlantique"');
    expect(html).toMatch(/<button[^>]*disabled[^>]*aria-label="Inverser le départ et l’arrivée"/);
  });
});
