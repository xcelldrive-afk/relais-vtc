import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {ChangeContext} from "@/lib/passenger-change-requests";
const user=vi.fn(),read=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/passenger-change-requests",()=>({passengerChangeContext:(...a:unknown[])=>read(...a)}));
vi.mock("./change-form",()=>({ChangeForm:()=>createElement("button",null,"Envoyer la demande")}));
const {default:Page}=await import("./page");
const base:ChangeContext={reference:"RV-2710-100001",pickup_at:"2027-10-01T10:00:00Z",pickup:"Gare fictive",dropoff:"Aéroport fictif",company:"Référent fictif",status:"draft",can_request:true,request:null};
const pending={id:"11111111-1111-4111-8111-111111111111",kind:"cancel" as const,note:"Demande fictive",created_at:"2027-10-01T08:00:00Z",read_at:null};
const params={searchParams:Promise.resolve({reference:base.reference})};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubGlobal("React",React);user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});read.mockResolvedValue(base);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("gestion privée de la réservation",()=>{
 it("ne lit rien sans identité vérifiée",async()=>{user.mockResolvedValue({id:"passenger",emailVerified:false});await expect(Page(params)).rejects.toThrow("REDIRECT");expect(read).not.toHaveBeenCalled();});
 it("ne révèle rien pour une course d'un autre compte",async()=>{read.mockResolvedValue(null);await expect(Page(params)).rejects.toThrow("NOT_FOUND");expect(read).toHaveBeenCalledWith("passenger",base.reference);});
 it("distingue demande en attente et annulation effective",async()=>{
  read.mockResolvedValue({...base,request:pending});const html=renderToStaticMarkup(await Page(params));
  expect(html).toContain("En attente de lecture");expect(html).toContain("Demande d’annulation");expect(html).not.toContain("Envoyer la demande");expect(html).toContain("restent inchangés");
 });
 it("lecture du référent ne signifie pas accord",async()=>{
  read.mockResolvedValue({...base,request:{...pending,read_at:"2027-10-01T08:10:00Z"}});
  const html=renderToStaticMarkup(await Page(params));expect(html).toContain("Lue par votre chauffeur");expect(html).toContain("ne constitue pas un accord");expect(html).toContain("Envoyer la demande");
 });
 it("dossier fermé ou base indisponible : pas de formulaire",async()=>{
  read.mockResolvedValue({...base,can_request:false});expect(renderToStaticMarkup(await Page(params))).not.toContain("Envoyer la demande");
  read.mockRejectedValue(Error("offline"));expect(renderToStaticMarkup(await Page(params))).not.toContain("Envoyer la demande");
 });
});
