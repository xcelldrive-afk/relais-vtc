import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import {NetworkQuoteComparison} from "./network-quote-comparison";
import type {NetworkQuoteComparison as Comparison} from "@/lib/network-quotes";
const item:Comparison={state:"open",round_id:"11111111-1111-4111-8111-111111111111",commission_bp:0,expires_at:"2026-12-23T09:30:00Z",items:[{company:"Chauffeur A",answered_at:"2026-12-23T09:00:00Z",total_cents:6500,net_cents:6058},{company:"Chauffeur B",answered_at:null,total_cents:null,net_cents:null}]};
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
describe("comparaison des montants",()=>{
 it("distingue TTC, montant chauffeur estimé et attente",()=>{
  const html=renderToStaticMarkup(createElement(NetworkQuoteComparison,{data:item}));
  expect(html).toContain("65,00");expect(html).toContain("60,58");expect(html).toContain("En attente");expect(html).toContain("Aucune attribution");
 });
 it("une comparaison obsolète n’est pas présentée comme active",()=>{
  const html=renderToStaticMarkup(createElement(NetworkQuoteComparison,{data:{...item,state:"stale"}}));
  expect(html).toContain("Demande modifiée");
  expect(html).toContain("ne sont plus actives");
  expect(html).not.toContain("Comparaison en cours");
 });
});
