import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {Tracking} from "@/lib/tracking";
const track=vi.fn();
vi.mock("@/lib/tracking",async orig=>({...await orig<typeof import("@/lib/tracking")>(),getTracking:(...a:unknown[])=>track(...a)}));
vi.mock("@/lib/db",()=>({sqlOwner:()=>{throw new Error("Pas de base réelle");}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("./refresh-tracking",()=>({RefreshTracking:()=>createElement("button",null,"Actualiser")}));
vi.mock("./cancel-form",()=>({CancelForm:()=>createElement("button",null,"Annuler")}));
vi.mock("./review-form",()=>({ReviewForm:()=>createElement("form",null,"Avis")}));
const {default:Page}=await import("./page");
const token="AbCdEfGhIjKlMnOpQrStUv_-";
const ride:Tracking={reference:"RV-2612-000042",status:"accepted",pickupAt:new Date("2026-12-24T11:00:00Z"),pickupAddress:"Gare fictive",dropoffAddress:"Aéroport fictif",totalCents:7000,ownerCompany:"Référent fictif",driverCompany:"Collègue fictif",driverPhone:"+33600000002",vehicleLabel:"Berline fictive",plate:"AA-000-AA",canCancel:true,canReview:false,reviewed:false};
const render=async(overrides:Partial<Tracking>={})=>{track.mockResolvedValue({...ride,...overrides});return renderToStaticMarkup(await Page({params:Promise.resolve({token})}));};
beforeEach(()=>{track.mockReset();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("suivi premium passager",()=>{
  it("affiche l’étape actuelle et sa progression réelle, sans carte GPS fictive",async()=>{
    const html=await render({status:"en_route"});
    expect(html).toContain("Étape 3 sur 6");
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Votre chauffeur est en route");
    expect(html).toContain("Collègue fictif");
    expect(html).toContain("Gare fictive");
    expect(html).toContain("Aéroport fictif");
  });
  it("une demande réseau en attente n'affiche aucun chauffeur attribué ni prix final",async()=>{
    const html=await render({status:"confirmed",networkState:"pending"});
    expect(html).toContain("Étape 1 sur 6");
    expect(html).toContain("Recherche d’un chauffeur du réseau");
    expect(html).not.toContain("Collègue fictif");
    expect(html).not.toContain("AA-000-AA");
    expect(html).not.toContain("+33600000002");
    expect(html).toContain("Montant de la demande");
  });
  it("l’annulation ne présente pas une barre d’avancement ni un chauffeur",async()=>{
    const html=await render({status:"cancelled",canCancel:false});
    expect(html).toContain("Course annulée");
    expect(html).not.toContain("Étape ");
    expect(html).not.toContain("Actualiser");
    expect(html).not.toContain("Collègue fictif");
  });
  it("une course terminée indique les six étapes et l’avis disponible",async()=>{
    const html=await render({status:"completed",canCancel:false,canReview:true});
    expect(html).toContain("Étape 6 sur 6");
    expect(html).toContain("Avis");
    expect(html).not.toContain("Actualiser");
  });
});
