import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const {PilotRevenuePanel}=await import("./pilot-revenue");
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("distingue les trois montants et ne les additionne pas",()=>{
 const html=renderToStaticMarkup(createElement(PilotRevenuePanel,{report:[{month:"2026-12",driven:2,sharedOut:1,driverCents:5495,sharerCents:1031,driverBookings:1,sharerBookings:1,invoiceCents:7000,invoiceCount:1}]}));
 expect(html).toContain("Conduite · registre test");expect(html).toContain("Commissions · registre test");expect(html).toContain("Factures test TTC");expect(html).toContain("Aucun encaissement");expect(html).toContain("/espace/chiffres/export");expect(html).not.toContain("135,26");
});
it("une lecture indisponible ne rend ni zéros ni lien de téléchargement",()=>{
 const html=renderToStaticMarkup(createElement(PilotRevenuePanel,{report:null}));
 expect(html).toContain("indisponible");expect(html).not.toContain("/espace/chiffres/export");expect(html).not.toContain("0,00");
});
