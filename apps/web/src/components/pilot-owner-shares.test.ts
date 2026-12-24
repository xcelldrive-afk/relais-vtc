import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("next/link",()=>({default:({children,href,...p}:{children:ReactNode;href:string})=>createElement("a",{href,...p},children)}));
const {PilotOwnerShares}=await import("./pilot-owner-shares");
const counts={open:1,soon:1,expired:1,assigned:1,returned:1,withdrawn:1,closed:1,past:1,review:1};
const base={id:"fictif",reference:"RV-2612-000042",pickupAt:new Date("2026-12-25T09:00:00Z"),pickup:"Départ",dropoff:"Arrivée",commissionBp:0,targeted:true,expiresAt:new Date("2026-12-24T10:00:00Z"),withdrawnLate:false};
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("distinction offre expirée, effectivement attribuée et rendue tardivement",()=>{
 const html=renderToStaticMarkup(createElement(PilotOwnerShares,{data:{counts,matched:31,items:[{...base,state:"expired"},{...base,id:"f2",state:"assigned",commissionBp:1500},{...base,id:"f3",state:"returned",withdrawnLate:true},{...base,id:"f4",state:"open"}]},query:{filter:"tout",page:1,q:"Gare"}}));
 expect(html).toContain("Offre expirée");expect(html).toContain("Chauffeur attribué");expect(html).toContain("Course rendue");expect(html).toContain("Désistement tardif");expect(html).toContain("Sans commission");expect(html).toContain("etat=tout&amp;q=Gare&amp;page=2");
 expect(html).toContain("aucune prise en charge garantie");
});
it("lecture indisponible sans faux zéro ou action automatique",()=>{
 const html=renderToStaticMarkup(createElement(PilotOwnerShares,{data:null,query:{filter:"suivre",page:1,q:""}}));
 expect(html).toContain("indisponible");expect(html).not.toContain("0 dossier");
});
