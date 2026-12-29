import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {SceneHero} from "./scene-hero";

vi.mock("next/link",()=>({default:({children,href,...rest}:{children:React.ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());

const file=(path:string)=>readFileSync(new URL(path,import.meta.url),"utf8");
describe("scènes de transfert Relais",()=>{
 it("illustre un transfert aéroport-hôtel sans masquer la réservation ou inventer une course",()=>{
  const props={title:"Transfert test",lead:"Un trajet à préparer.",journey:{from:"airport" as const,to:"hotel" as const},children:createElement("a",{href:"/reserver"},"Voir les prix")};
  const h=renderToStaticMarkup(createElement(SceneHero,props));
  expect(h).toContain('data-journey="airport-hotel"');
  for(const name of ["plane","rides","hotel"])expect(h).toContain('data-icon="'+name+'"');
  expect(h).toContain('href="/reserver"');expect(h).toContain("Voir les prix");
  expect(h).toContain('aria-hidden="true"');expect(h).not.toContain("Course confirmée");
 });
 it("distingue la gare, la destination et le trajet inverse",()=>{
  for(const [from,to,start,end] of [["station","address","train","pin"],["address","airport","pin","plane"]] as const){
    const h=renderToStaticMarkup(createElement(SceneHero,{title:"Trajet test",lead:"Guide",...{journey:{from,to}}}));
    expect(h).toContain('data-journey="'+from+'-'+to+'"');
    expect(h.indexOf('data-icon="'+start+'"')).toBeLessThan(h.indexOf('data-icon="rides"'));
    expect(h.indexOf('data-icon="rides"')).toBeLessThan(h.indexOf('data-icon="'+end+'"'));
  }
 });
 it("intègre les scènes à la couverture nationale, régionale et aux pages de départs",()=>{
   for(const path of ["./airport-transfer-landing.tsx","./west-transfer-landing.tsx","../app/trajets/transfert-aeroport/[aeroport]/page.tsx","../app/chauffeurs/[ville]/[lieu]/page.tsx","../app/trajets/[trajet]/page.tsx"])expect(file(path)).toContain("journey=");
   const international=file("./international-transfer.tsx");
   expect(international).toContain("<JourneyRibbon");expect(international).toContain("lang={lang}");
 });
 it("n'active la cinématique à défilement que sur une fenêtre assez haute et avec mouvement autorisé",()=>{
   const story=file("./night-ride.tsx"),css=file("../app/globals.css");
   expect(story).toContain("RIDE_MOTION_QUERY");expect(story).toContain("media.addEventListener");
   const query="(prefers-reduced-motion: no-preference) and (min-height: 30rem)";
   expect(story).toContain(query);expect(css).toContain(`@media ${query} {\n  .trajet {`);
   expect(css).toContain("relais-journey-trace");
 });
 it("harmonise les actions de réservation et les guides utiles",()=>{
   expect(file("./booking-start.tsx")).toContain('name="swap"');
   expect(file("./booking-start.tsx")).toContain('name="calendar"');
   expect(file("./guide-links.tsx")).toContain("IconBadge");
   expect(file("./contextual-transfer-links.tsx")).toContain("IconBadge");
 });
});
