import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const {PortfolioList,PortfolioMetrics}=await import("./client-portfolio");
const summary={clients:2,completed:3,grossCents:14000,commissionCents:1031};
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
it("présente les indicateurs du mois sans prétendre qu'ils correspondent à un paiement",()=>{
 const html=renderToStaticMarkup(createElement(PortfolioMetrics,{summary,period:"mois"}));
 expect(html).toContain("Ce mois-ci");
 expect(html).toContain("dates de prise en charge prévues");
 expect(html).toContain("aucun versement réel");
});
it("conserve période, tri et filtres de compte sur la page suivante",()=>{
 const html=renderToStaticMarkup(createElement(PortfolioList,{data:{summary,matched:51,items:[{id:"fictif",fullName:"Client fictif",phone:null,email:null,company:null,rides:1,completed:1,grossCents:7000,commissionCents:0,linkStatus:"linked"}]},page:1,q:"Client",filters:{period:"mois",sort:"commissions",account:"rattaches"}}));
 expect(html).toContain("q=Client&amp;periode=mois&amp;tri=commissions&amp;compte=rattaches&amp;page=2");
 expect(html).toContain("51 fiche(s)");
});
