import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import * as tools from "@/lib/pilot-workspace-tools";
import {WorkspaceMenu} from "./workspace-menu";
import {MonthBars} from "./month-bars";

vi.mock("next/link",()=>({default:({children,href,prefetch:_p,...rest}:{children:React.ReactNode;href:string;prefetch?:boolean})=>createElement("a",{href,...rest},children)}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());

describe("retrouver un outil métier",()=>{
 const groups=tools.DRIVER_TOOL_GROUPS;
 const filter=(query:string, input:readonly tools.ToolGroup[]=groups):readonly tools.ToolGroup[]=>tools.filterWorkspaceTools(input,query);
 it("trouve sans accents, sans respecter la casse, avec plusieurs mots",()=>{
  expect(filter("  REGLEMENTS courses ").flatMap(g=>g.links.map(l=>l.href))).toEqual(["/espace/documents/reglements"]);
 });
 it("retrouve les outils de la rubrique en recherchant son nom",()=>{
  expect(filter("vehicules equipes")).toEqual([groups.find(g=>g.label==="Véhicules et équipes")]);
 });
 it("ne crée jamais de lien absent du périmètre et traite les recherches vides",()=>{
  const admin=tools.adminToolGroups(false);
  expect(filter("règlements de test",admin)).toEqual([]);
  expect(filter("  ",admin)).toEqual(admin);
  expect(filter("zzzzz",groups)).toEqual([]);
 });
 it("présente un champ de filtre nommé et un compteur annoncé",()=>{
  const h=renderToStaticMarkup(createElement(WorkspaceMenu,{title:"Menu",groups}));
  expect(h).toContain("Retrouver un outil");
  expect(h).toContain('type="search"');
  expect(h).toContain('aria-live="polite"');
  expect(h).toContain("Nouvelle course");
 });
});

describe("histogramme accessible",()=>{
 it("ne force pas douze arrêts clavier et donne la dernière valeur lisible",()=>{
  const items=Array.from({length:12},(_,i)=>({month:`2026-${String(i+1).padStart(2,"0")}`,value:i,label:`${i} courses`}));
  const h=renderToStaticMarkup(createElement(MonthBars,{title:"Courses",items}));
  expect(h).not.toContain('tabindex="0"');
  expect(h).toContain("Dernier mois");
  expect(h).toContain("11 courses");
  expect(h).toContain("Le détail de chaque mois");
 });
 it("signale clairement une série vide",()=>{
  const h=renderToStaticMarkup(createElement(MonthBars,{title:"Courses",items:[]}));
  expect(h).toContain("Aucune donnée mensuelle");
 });
});
