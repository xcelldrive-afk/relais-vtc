import * as React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {PassengerPublication} from "@/lib/network-publication";
const read=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:React.ReactNode;href:string})=>React.createElement("a",{href},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:async()=>({id:"passager-fictif",emailVerified:true,email:"passager@example.test"})}));
vi.mock("@/lib/network-publication",()=>({getPassengerPublication:()=>read(),getNetworkQuoteReview:async()=>null}));
vi.mock("./choose-form",()=>({PassengerChooseForm:({invite}:{invite:string})=>React.createElement("button",null,invite)}));
vi.mock("./actions",()=>({choosePassengerQuoteAction:async()=>null,confirmPassengerQuoteAction:async()=>null,consentPassengerRepriceAction:async()=>null}));
const {default:Page}=await import("./page");
const base:PassengerPublication={
  reference:"RV-2612-004200",state:"open",pickup:"Gare",dropoff:"Aéroport",
  pickup_at:"2027-01-03T11:00:00Z",category:"berline",expires_at:"2027-01-02T11:00:00Z",
  selected_id:null,selected_at:null,items:[
    {id:"blocked",company:"Option indisponible",total_cents:4000,available:false},
    {id:"high",company:"Option Premium",total_cents:9000,available:true},
    {id:"low",company:"Option Éco",total_cents:6500,available:true},
  ]
};
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const render=async(data:PassengerPublication)=>{read.mockResolvedValue(data);return renderToStaticMarkup(await Page({searchParams:Promise.resolve({reference:base.reference})}));};
describe("choix réseau passager",()=>{
  it("compare uniquement les prix TTC choisissables et les classe du moins cher au plus cher",async()=>{
    const html=await render(base);
    expect(html).toContain("2 propositions disponibles");
    expect(html).toContain("Prix le plus bas");
    expect(html.indexOf("Option Éco")).toBeLessThan(html.indexOf("Option Premium"));
    expect(html.indexOf("Option Premium")).toBeLessThan(html.indexOf("Option indisponible"));
    expect(html).toContain("65,00");expect(html).toContain("90,00");
    expect(html).not.toContain("<button>blocked</button>");
  });
  it("n'annonce aucun meilleur prix si toute la publication a expiré",async()=>{
    const html=await render({...base,state:"expired"});
    expect(html).not.toContain("Prix le plus bas");
    expect(html).not.toContain("propositions disponibles");
    expect(html).not.toContain("<button>");
  });
  it("affiche le choix déjà enregistré en premier sans proposer de second choix",async()=>{
    const html=await render({...base,selected_id:"high"});
    expect(html.indexOf("Option Premium")).toBeLessThan(html.indexOf("Option Éco"));
    expect(html).toContain("Proposition choisie");
    expect(html).not.toContain("<button>");
    expect(html).not.toContain("Prix le plus bas");
  });
  it("signale l'absence de proposition choisissable sans présenter de prix d'appel",async()=>{
    const html=await render({...base,items:base.items.map(item=>({...item,available:false}))});
    expect(html).toContain("Aucune proposition disponible");
    expect(html).not.toContain("Prix le plus bas");
    expect(html).not.toContain("<button>");
  });
  it("reconnaît les prix ex aequo sans inventer un classement qualitatif",async()=>{
    const html=await render({...base,items:base.items.map(item=>item.id==="high"?{...item,total_cents:6500}:item)});
    expect(html.match(/Prix le plus bas/g)).toHaveLength(2);
  });
});
