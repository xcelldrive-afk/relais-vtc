import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {beforeEach,afterEach,expect,it,vi} from "vitest";
import type {Dashboard} from "@/lib/dashboard";
vi.mock("next/link",()=>({default:({children,href,prefetch:_prefetch,...rest}:{children:ReactNode;href:string;prefetch?:boolean})=>createElement("a",{href,...rest,...(_prefetch===false?{"data-prefetch":"false"}:{})},children)}));
const {PilotDriverCockpit}=await import("./pilot-driver-cockpit");
const NOW=new Date("2026-12-24T11:00:00Z");
const r={id:"22222222-2222-4222-8222-222222222222",reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T12:00:00Z"),pickupAddress:"Gare fictive",dropoffAddress:"Aéroport fictif",status:"accepted",totalCents:5200,clientName:null,isOwner:true,durationS:2700};
const dash:Dashboard={today:[r],nextRide:r,pendingRequests:0,webRequests:0,openQuotes:0,month:{rides:0,invoicedCents:0},setup:{tariff:true,billing:true,vehicle:true,feed:true}};
const defaults={driver:{slug:"test",company_name:"Société fictive",city:"Nantes",status:"verified" as const},dash,offerCount:0,followups:0,bookingPage:null,now:NOW,footer:null};
const render=(p:Partial<Parameters<typeof PilotDriverCockpit>[0]>)=>renderToStaticMarkup(createElement(PilotDriverCockpit,{...defaults,...p}));
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("présente les dossiers à vérifier avant les compteurs commerciaux, sans prétendre qu'ils sont absents ou attribués",()=>{
  const html=render({priorities:{total:9,items:[{id:r.id,reference:r.reference,pickupAt:new Date("2026-12-24T10:00:00Z"),category:"overdue"},{id:"33333333-3333-4333-8333-333333333333",reference:"RV-2612-000043",pickupAt:new Date("2026-12-24T10:30:00Z"),category:"network"}]},nextPayment:"required"});
  expect(html).toContain("À vérifier");
  expect(html).toContain("Horaire dépassé");
  expect(html).toContain("Chauffeur à attribuer");
  expect(html).toContain("2 sur 9");
  expect(html).toContain("En attente de règlement");
  expect(html).toContain("Consulter la course");
  expect(html).not.toContain("Rien à traiter");
  expect(html.indexOf("Horaire dépassé")).toBeLessThan(html.indexOf("Mon activité"));
});
it("une lecture indisponible ne signifie pas zéro priorité",()=>{
  const html=render({priorities:null,nextPayment:"unavailable"});
  expect(html).toContain("Priorités opérationnelles indisponibles");
  expect(html).toContain("Validation indisponible");
  expect(html).not.toContain("Rien à traiter");
});

it("ne confond pas une demande réseau non attribuée et une course à conduire dans le planning",()=>{const html=render({dash:{...dash,nextRide:null,today:[{...r,status:"confirmed",networkPending:true}]},priorities:{total:1,items:[{id:r.id,reference:r.reference,pickupAt:r.pickupAt,category:"network"}]}});expect(html).toContain("Recherche chauffeur");expect(html).not.toContain("Ouvrir la course");});
