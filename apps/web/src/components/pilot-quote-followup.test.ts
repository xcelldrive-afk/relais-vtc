import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("next/link",()=>({default:({children,href,...p}:{children:ReactNode;href:string})=>createElement("a",{href,...p},children)}));
const {PilotQuoteFollowup}=await import("./pilot-quote-followup");
const counts={prepare:1,open:1,soon:1,expired:1,revoked:0,past:1,review:0};
const base={id:"fictif",reference:"RV-2612-000042",clientName:"Client fictif",pickupAt:new Date("2026-12-25T09:00:00Z"),pickup:"Départ",dropoff:"Arrivée",totalCents:7000,expiresAt:null};
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("distingue lien créé et transmission non vérifiée, départ passé et lien expiré",()=>{
 const html=renderToStaticMarkup(createElement(PilotQuoteFollowup,{data:{counts,matched:31,items:[{...base,state:"prepare"},{...base,id:"f2",state:"open",expiresAt:new Date("2026-12-24T10:00:00Z")},{...base,id:"f3",state:"expired"},{...base,id:"f4",state:"past"}]},query:{filter:"tout",page:1,q:"Client"}}));
 expect(html).toContain("Lien à créer");expect(html).toContain("Lien valable");expect(html).toContain("envoi non vérifié");expect(html).toContain("Lien expiré");expect(html).toContain("Départ passé");expect(html).toContain("etat=tout&amp;q=Client&amp;page=2");
});
it("lecture indisponible explicite, sans faux compteur",()=>{
 const html=renderToStaticMarkup(createElement(PilotQuoteFollowup,{data:null,query:{filter:"suivre",page:1,q:""}}));
 expect(html).toContain("indisponible");expect(html).not.toContain("0 dossier");
});
