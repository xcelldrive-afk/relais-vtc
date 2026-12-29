import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import * as icons from "./icons";
import {AirportInterestLinks} from "./airport-interest-links";
import {WorkspaceTools} from "./workspace-tools";
import {DRIVER_TOOL_GROUPS,ADMIN_TOOL_GROUPS} from "@/lib/pilot-workspace-tools";

vi.mock("next/link",()=>({default:({children,href,prefetch:_p,...rest}:{children:React.ReactNode;href:string;prefetch?:boolean})=>createElement("a",{href,...rest},children)}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());

describe("identité pictographique Relais",()=>{
 it("a des glyphes distincts pour les services et les outils, décoratifs et non focusables",()=>{
   const names=["plane","train","rides","hotel","luggage","network","wallet","chart","shield","document","inbox","settings","compass","swap"] as const;
   const shapes=names.map(name=>{
     const h=renderToStaticMarkup(createElement(icons.Icon,{name:name as icons.IconName}));
     expect(h).toContain('aria-hidden="true"');expect(h).toContain('focusable="false"');
     expect(h).toContain('data-icon="'+name+'"');
     const d=[...h.matchAll(/<path[^>]+d="([^"]+)"/g)].map(m=>m[1]).join("|");
     expect(d.length).toBeGreaterThan(10);return d;
   });
   expect(new Set(shapes).size).toBe(names.length);
 });
 it("propose un pictogramme de service à deux tons sans texte accessible redondant",()=>{
   const Badge=Reflect.get(icons,"IconBadge") as React.ComponentType<{name:string;tone:string}>;
   const h=renderToStaticMarkup(createElement(Badge,{name:"hotel",tone:"deep"}));
   expect(h).toContain('aria-hidden="true"');expect(h).toContain('data-icon="hotel"');expect(h).toContain("relais-pictogram");
 });
 it("distingue l'hôtel, la gare, le taxi et la réservation dans les guides",()=>{
   const h=renderToStaticMarkup(createElement(AirportInterestLinks,{}));
   for(const name of ["hotel","train","rides","document"])expect(h).toContain('data-icon="'+name+'"');
   expect(h).toContain("Hôtel réservé sur Booking.com");
   expect(h).toContain('href="/guides/taxi-aeroport"');
 });
 it("identifie les familles d’outils métier sans introduire de nouveaux liens",()=>{
   const driver=renderToStaticMarkup(createElement(WorkspaceTools,{groups:DRIVER_TOOL_GROUPS}));
   const admin=renderToStaticMarkup(createElement(WorkspaceTools,{groups:ADMIN_TOOL_GROUPS}));
   for(const name of ["network","wallet","rides","clients","settings"])expect(driver).toContain('data-icon="'+name+'"');
   for(const name of ["compass","shield"])expect(admin).toContain('data-icon="'+name+'"');
   expect(driver).not.toContain('href="/admin');expect(admin).not.toContain('href="/espace');
 });
 it("préserve les liens du héros et complète les trois portes d’entrée du voyage",()=>{
   const h=readFileSync(new URL("./home-hero.tsx",import.meta.url),"utf8");
   for(const path of ["/guides/taxi-aeroport","/guides/taxi-gare","/trajets/transfert-aeroport-hotel","/reserver"])expect(h).toContain(path);
   expect(h).toContain("<IconBadge");
   expect(h).toContain("Voir mon prix");
 });
});
