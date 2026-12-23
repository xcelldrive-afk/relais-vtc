import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const read=vi.fn(),guard=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string;className?:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:()=>guard()}));
vi.mock("@/lib/payments/admin-payments",async orig=>({...await orig<typeof import("@/lib/payments/admin-payments")>(),adminPayments:(...a:unknown[])=>read(...a)}));
const {default:Page}=await import("./page");
const base={counts:{all:1,attention:1,waiting:0,paid:0},validatedCents:0,matched:1,policyEnabled:false,items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-25T10:00:00Z"),state:"review_required",bookingStatus:"accepted",priceCents:3825,attempts:[{number:1,state:"review_required",cents:3825,createdAt:new Date("2026-12-23T12:00:00Z"),expiresAt:new Date("2026-12-23T12:45:00Z"),paidAt:new Date("2026-12-23T13:00:00Z"),localExpired:false}]}]};
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");guard.mockResolvedValue("admin-fictif");read.mockResolvedValue(base);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("suivi règlements",()=>{
 it("ne lit rien avant autorisation admin et refuse hors pilote",async()=>{
  guard.mockRejectedValueOnce(Error("NOT_ADMIN"));await expect(Page({searchParams:Promise.resolve({})})).rejects.toThrow("NOT_ADMIN");expect(read).not.toHaveBeenCalled();
  vi.stubEnv("RELAIS_PILOT","0");await expect(Page({searchParams:Promise.resolve({})})).rejects.toThrow("NOT_FOUND");expect(read).not.toHaveBeenCalled();
 });
 it("affiche une anomalie, les montants simulés et les tentatives sans action de débit",async()=>{
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"attention"})}));
  expect(html).toContain("RV-2612-000042");expect(html).toContain("Règlement à vérifier");expect(html).toContain("Tentative 1");expect(html).toContain("38,25");expect(html).toContain("Aucun fonds réel");expect(html).not.toContain("Rembourser");expect(read).toHaveBeenCalledWith("admin-fictif","attention",1,null);
 });
 it("une panne n'affiche aucun faux total",async()=>{
  read.mockRejectedValueOnce(Error("offline"));
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));
  expect(html).toContain("Règlements indisponibles");expect(html).not.toContain("Montant TTC validé");
 });
});
