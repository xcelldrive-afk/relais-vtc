import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {readTransportReference} from "@/lib/transport-reference";
vi.mock("@/lib/transport-lookup-action",()=>({transportLookupAction:vi.fn()}));
vi.mock("./transport-delay",()=>({TransportDelay:({until}:{until:string})=>createElement("button",{"data-until":until},"Enregistrer ce retard")}));
import {TransportArrivalPanel,TransportArrivalResult} from "./transport-arrival-panel";
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
it("réaffiche le lieu et la date du billet sans modifier la date de course",()=>{
 const html=renderToStaticMarkup(createElement(TransportArrivalPanel,{date:"2026-12-26T01:00",reference:readTransportReference("[Vol AF7501 | arrivée 2026-12-25 | CDG | départ 2026-12-24]")}));
 expect(html).toContain('value="CDG" selected=""');
 expect(html).toContain('value="2026-12-25"');
 expect(html).toContain('value="2026-12-24"');
 expect(html).toContain('value="AF7501"');
 expect(html).not.toContain("date de prise en charge est préremplie");
});
it("n'offre pas de recherche encore valide si le lieu est inconnu",()=>{
 const html=renderToStaticMarkup(createElement(TransportArrivalPanel,{date:"2026-12-25T01:00",reference:readTransportReference("Vol : AF7501")}));
 expect(html).toContain('value="" selected=""');
 expect(html).not.toContain('value="NTE" selected=""');
 expect(html).toMatch(/disabled=""[^>]*>Vérifier l’horaire/);
 expect(html).toContain("date de prise en charge est préremplie");
});
it("demande une vérification manuelle pour des références contradictoires",()=>{
 const html=renderToStaticMarkup(createElement(TransportArrivalPanel,{date:"2026-12-25T01:00",reference:readTransportReference("Vol : AF7501 · Train 8911")}));
 expect(html).toContain("informations contradictoires");
 expect(html).not.toContain('value="AF7501"');
 expect(html).toMatch(/disabled=""[^>]*>Vérifier l’horaire/);
});

type ResultProps=Parameters<typeof TransportArrivalResult>[0];
const recent={status:"found",provider:"flightbyte",scheduled:"2026-12-25T10:00",estimated:"2026-12-25T10:40",actual:null,quality:"realtime",transportStatus:"delayed",checkedAt:"2026-12-25T09:00:00.000Z"} as const;
const renderResult=(result:ResultProps["result"],now:number)=>renderToStaticMarkup(createElement(TransportArrivalResult,{date:"2026-12-25T10:15",kind:"flight",result,delayFor:"fixture",now}));
it("propose le retard uniquement pour une consultation récente à heure estimée ultérieure",()=>{
 const html=renderResult(recent,Date.parse("2026-12-25T09:01:00Z"));
 expect(html).toContain("Enregistrer ce retard");expect(html).toContain("2026-12-25T10:40");
 expect(html).not.toContain("Consultation à renouveler");
});
it("une consultation de deux minutes ou plus ne propose plus d’enregistrer le retard",()=>{
 const html=renderResult(recent,Date.parse("2026-12-25T09:02:00Z"));
 expect(html).toContain("Consultation à renouveler");expect(html).not.toContain("Enregistrer ce retard");expect(html).toContain("Source consultée");expect(html).toContain("10:40");
});
it.each([undefined,"invalid","2026-12-25T10:00:00.000Z"])("une date de consultation non fiable (%s) ne permet pas la suggestion",checkedAt=>{
 const html=renderResult({...recent,checkedAt},Date.parse("2026-12-25T09:01:00Z"));
 expect(html).toContain("Consultation à renouveler");expect(html).not.toContain("Enregistrer ce retard");
});
it.each(["cancelled","diverted"] as const)("ne propose pas de retard si le statut est %s, même avec une heure estimée",transportStatus=>{
 const html=renderResult({...recent,transportStatus},Date.parse("2026-12-25T09:01:00Z"));
 expect(html).not.toContain("Enregistrer ce retard");
});
it("un horaire théorique ne suffit pas à proposer un retard",()=>{
 const html=renderResult({...recent,quality:"scheduled",transportStatus:null},Date.parse("2026-12-25T09:01:00Z"));
 expect(html).not.toContain("Enregistrer ce retard");
});
