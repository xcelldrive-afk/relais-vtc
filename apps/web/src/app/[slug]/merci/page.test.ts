import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {Tracking} from "@/lib/tracking";
const track=vi.fn();
vi.mock("@/lib/tracking",async orig=>({...await orig<typeof import("@/lib/tracking")>(),getTracking:(...a:unknown[])=>track(...a)}));
vi.mock("@/lib/db",()=>({sqlOwner:()=>{throw new Error("Pas de base réelle");}}));
vi.mock("@/lib/public-booking",()=>({getPublicDriver:async()=>({company:"Chauffeur fictif",slug:"recette"})}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const {default:Page}=await import("./page");
const token="AbCdEfGhIjKlMnOpQrStUv_-";
const ref="RV-2612-000042";
const item:Tracking={reference:ref,status:"draft",pickupAt:new Date("2026-12-24T11:00:00Z"),pickupAddress:"Gare fictive",dropoffAddress:"Aéroport fictif",totalCents:7000,ownerCompany:"Chauffeur fictif",driverCompany:"Chauffeur fictif",driverPhone:null,vehicleLabel:null,plate:null,canCancel:false,canReview:false,reviewed:false};
const render=async(search:Record<string,string|string[]|undefined>)=>renderToStaticMarkup(await Page({params:Promise.resolve({slug:"recette"}),searchParams:Promise.resolve(search) as Promise<{ref?:string;suivi?:string}>}));
beforeEach(()=>{track.mockReset();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("accusé de réception vérifié",()=>{
  it("affiche le reçu avec un lien privé si le jeton et la référence correspondent",async()=>{
    track.mockResolvedValue(item);
    const html=await render({ref,suivi:token});
    expect(html).toContain("Demande reçue");
    expect(html).toContain(ref);
    expect(html).toContain("Gare fictive");
    expect(html).toContain("/suivi/"+token);
    expect(html).not.toContain("Course confirmée");
  });
  it("ne promet pas de chauffeur si le réseau n'a pas encore accepté",async()=>{
    track.mockResolvedValue({...item,status:"confirmed",networkState:"pending"});
    const html=await render({ref,suivi:token});
    expect(html).toContain("Recherche d’un chauffeur du réseau");
    expect(html).not.toContain("Course confirmée");
  });
  it("affiche l'état réel après annulation, même avec un ancien lien",async()=>{
    track.mockResolvedValue({...item,status:"cancelled"});
    expect(await render({ref,suivi:token})).toContain("Course annulée");
  });
  it("n'affiche ni les détails ni le lien si la référence ne correspond pas",async()=>{
    track.mockResolvedValue(item);
    const html=await render({ref:"RV-2612-000043",suivi:token});
    expect(html).toContain("Impossible de vérifier");
    expect(html).not.toContain("Gare fictive");
    expect(html).not.toContain("/suivi/"+token);
  });
  it("ne confirme pas quand le jeton est inconnu",async()=>{
    track.mockResolvedValue(null);
    const html=await render({ref,suivi:token});
    expect(html).toContain("Impossible de vérifier");
    expect(html).not.toContain("Demande envoyée");
  });
  it("ne confirme pas quand la base est indisponible",async()=>{
    track.mockRejectedValue(Error("erreur privée"));
    const html=await render({ref,suivi:token});
    expect(html).toContain("Ne renvoyez pas");
    expect(html).not.toContain("erreur privée");
  });
  it.each([{ref},{ref,suivi:[token,token]},{ref:"invalide",suivi:token},{ref,suivi:"court"}])("ne lit pas la base avec un lien incomplet ou ambigu",async search=>{
    const html=await render(search);
    expect(html).toContain("Impossible de vérifier");
    expect(html).not.toContain("Faire une autre demande");
    expect(track).not.toHaveBeenCalled();
  });
});
