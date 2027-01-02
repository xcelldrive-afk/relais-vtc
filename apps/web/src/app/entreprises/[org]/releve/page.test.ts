import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const data=vi.hoisted(()=>({names:[{name:"Société fictive"}],rows:[] as Record<string,unknown>[]}));
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:async()=>({id:"fictif",emailVerified:true})}));
vi.mock("@/lib/db",()=>({withUser:async()=>[data.names,data.rows]}));
const {default:Page}=await import("./page");
const org="11111111-1111-4111-8111-111111111111";
const row={reference:"RV-001",status:"completed",pickup_at:"2026-11-03T08:00:00Z",pickup_address:"Gare de Nantes",dropoff_address:"Aéroport Nantes",traveller:"Voyageur RH",center_code:"RH",center_label:"Ressources humaines",due_cents:"4500",invoice_number:"FA-001",tracking_token:"tok-1"};
const render=async(centre?:string|string[])=>renderToStaticMarkup(await Page({params:Promise.resolve({org}),searchParams:Promise.resolve({mois:"2026-11",centre})}));
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");data.names=[{name:"Société fictive"}];data.rows=[row,{...row,reference:"RV-002",center_code:"DIR",center_label:"Direction",traveller:"Voyageur DIR",due_cents:"3000",invoice_number:"FA-002"}]});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
describe("relevé entreprise par centre de coûts",()=>{
 it("affiche les centres et maintient le centre choisi dans les exports détaillés et synthétiques",async()=>{
  const html=await render("RH");
  expect(html).toContain('name="centre"');expect(html).toContain("Voyageur RH");expect(html).not.toContain("Voyageur DIR");expect(html).not.toContain("RV-002");
  expect(html).toContain("centre=RH");expect(html).toContain("mode=synthese");expect(html).toContain("sans noms ni adresses");
 });
 it("ne présente pas les données d'un autre centre en cas de filtre invalide",async()=>{
  for(const filter of ["AUTRE",["RH","DIR"]]){
   const html=await render(filter);expect(html).toContain("Centre introuvable");expect(html).not.toContain("Voyageur RH");expect(html).not.toContain("/fichier?");
  }
 });
 it("signale le relevé potentiellement incomplet et ne présente pas les totaux ou exports",async()=>{
  data.rows=Array.from({length:2000},(_,i)=>({...row,reference:"RV-"+i}));
  const html=await render();expect(html).toContain("limite de lecture");expect(html).not.toContain("/fichier?");expect(html).not.toContain("Voyageur RH");
 });
 it("refuse les membres non référents",async()=>{data.names=[];await expect(render()).rejects.toThrow("NOT_FOUND")});
});
