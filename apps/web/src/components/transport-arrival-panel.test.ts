import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {readTransportReference} from "@/lib/transport-reference";
vi.mock("@/lib/transport-lookup-action",()=>({transportLookupAction:vi.fn()}));
vi.mock("./transport-delay",()=>({TransportDelay:()=>null}));
import {TransportArrivalPanel} from "./transport-arrival-panel";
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
