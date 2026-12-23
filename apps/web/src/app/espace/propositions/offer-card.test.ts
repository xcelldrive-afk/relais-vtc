import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import type {Offer} from "@/lib/sharing/shares";
import type {AgendaConflict} from "@/lib/dispatch/availability";
vi.mock("./accept-button",()=>({AcceptButton:({shareId}:{shareId:string})=>createElement("button",{value:shareId},"Accepter")}));
const {OfferCard}=await import("./offer-card");
const now=new Date("2026-12-23T09:00:00Z");
const offer:Offer={shareId:"offre-fictive",bookingId:"course-fictive",pickupAt:new Date("2026-12-23T11:00:00Z"),pickupAddress:"Gare de Nantes, accès sud",dropoffAddress:"Aéroport Nantes Atlantique",passengers:4,luggage:2,vehicleCategory:"electrique",options:{},netCents:6526,expiresAt:new Date("2026-12-23T09:20:00Z"),fromCompany:"Partenaire fictif",targeted:true};
const render=(conflict:AgendaConflict)=>renderToStaticMarkup(createElement(OfferCard,{item:{offer,conflict},now}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
describe("carte d’offre chauffeur",()=>{
  it("affiche rémunération, échéance et catégorie sans révéler un prix client",()=>{
    const html=render(null);
    expect(html).toContain("Montant chauffeur estimé");
    expect(html).toContain("65,26");
    expect(html).toContain("Pour toi seulement");
    expect(html).toContain("Expire bientôt");
    expect(html).toContain("Électrique");
    expect(html).toContain("4 passagers");
    expect(html).toContain("Aucun conflit détecté");
    expect(html).not.toContain("Prix client");
  });
  it.each([["inconnu","Agenda non vérifié"],["absence","Absence déclarée"],["course","Chevauchement possible"]] as const)("affiche l’avertissement %s", (status,label)=>{
    const html=render(status);
    expect(html).toContain(label);
    expect(html).toContain("Vérifie ton planning avant d’accepter");
    expect(html).not.toContain("Aucun conflit détecté");
  });
});
