import { beforeEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
const db=vi.hoisted(()=>({user:null as null|{id:string;emailVerified:boolean},names:[{name:"Société fictive"}],rows:[] as Record<string,unknown>[]}));
vi.mock("@/lib/pilot-config",()=>({hasFullApp:()=>true}));
vi.mock("@/lib/auth",()=>({getCurrentUser:async()=>db.user}));
vi.mock("@/lib/db",()=>({withUser:async()=>[db.names,db.rows]}));
import { GET } from "./route";
const org="11111111-1111-4111-8111-111111111111";
const row={reference:"RV-001",status:"completed",pickup_at:"2026-11-03T08:00:00Z",pickup_address:"Adresse privée A",dropoff_address:"Adresse privée B",traveller:"Voyageur confidentiel",center_code:"RH",center_label:"Ressources humaines",due_cents:"4500",invoice_number:"FA-001",tracking_token:"tok-prive"};
const get=(q="")=>GET(new Request("http://x/r?mois=2026-11"+q),{params:Promise.resolve({org})});
beforeEach(()=>{db.user={id:"u",emailVerified:true};db.names=[{name:"Société fictive"}];db.rows=[row,{...row,reference:"RV-002",center_code:"DIR",center_label:"Direction",traveller:"Autre voyageur",due_cents:"3000",invoice_number:"FA-002"}]});
describe("exports confidentiels du relevé entreprise",()=>{
 it("exporte exactement le centre choisi, sans agréger les autres",async()=>{
  const r=await get("&format=csv&centre=RH"),csv=await r.text();
  expect(r.status).toBe(200);expect(csv).toContain("RV-001");expect(csv).not.toContain("RV-002");expect(csv).toMatch(/Total;.*45,00/);expect(r.headers.get("cache-control")).toContain("no-store");
 });
 it("refuse les centres inconnus et les paramètres multiples, sans revenir au relevé complet",async()=>{
  for(const q of ["&centre=INCONNU","&centre=RH&centre=DIR","&mode=autre","&mode=synthese&mode=detail"]){
   const r=await get("&format=csv"+q);expect(r.status).toBeGreaterThanOrEqual(400);expect(await r.text()).not.toContain("RV-001");
  }
 });
 it("produit une synthèse CSV par centre et un total, sans données voyageurs ni références",async()=>{
  const r=await get("&format=csv&mode=synthese"),csv=await r.text();
  expect(r.status).toBe(200);expect(csv).toContain("Ressources humaines");expect(csv).toContain("Direction");expect(csv).toContain("45,00");expect(csv).toContain("30,00");expect(csv).toContain("75,00");
  for(const secret of ["Voyageur confidentiel","Autre voyageur","Adresse privée","RV-001","FA-001","tok-prive"])expect(csv).not.toContain(secret);
  const pdf=await get("&mode=synthese&centre=RH");expect(pdf.status).toBe(200);expect(pdf.headers.get("content-disposition")).toContain("synthese");expect((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()).toBeGreaterThan(0);
 });
 it("refuse tout export lorsque la limite de lecture est atteinte ou l'accès manager absent",async()=>{
  db.rows=Array.from({length:2000},(_,i)=>({...row,reference:"RV-"+i}));
  expect((await get("&format=csv")).status).toBe(409);
  expect((await get("&format=csv&mode=synthese&centre=RH")).status).toBe(409);
  db.names=[];expect((await get("&format=csv&mode=synthese")).status).toBe(404);
 });
});
