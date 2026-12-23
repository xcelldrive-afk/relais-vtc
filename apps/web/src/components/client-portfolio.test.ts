import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement, type ReactNode } from "react";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const { PortfolioList,PortfolioMetrics }=await import("./client-portfolio");
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
describe("tableau de bord clients",()=>{
  const summary={clients:2,completed:3,grossCents:14000,commissionCents:1031};
  it("affiche les indicateurs sans assimiler chiffre généré à encaissement",()=>{
    const s=renderToStaticMarkup(createElement(PortfolioMetrics,{summary}));
    expect(s).toContain("CA généré TTC");expect(s).toContain("Commissions calculées");expect(s).toContain("Simulation uniquement");expect(s).toContain("aucun versement réel");
  });
  it("indique le compte lié, la commission à zéro et préserve la recherche en pagination",()=>{
    const s=renderToStaticMarkup(createElement(PortfolioList,{data:{summary,matched:51,items:[{id:"fictif",fullName:"Client fictif",phone:null,email:null,company:null,rides:1,completed:1,grossCents:7000,commissionCents:0,linkStatus:"linked"}]},page:1,q:"Client"}));
    expect(s).toContain("Compte rattaché");expect(s).toContain("Commission test");expect(s).toContain("/espace/clients/fictif");expect(s).toContain("q=Client&amp;page=2");
  });
});
