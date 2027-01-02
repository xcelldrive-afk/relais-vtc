import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const read=vi.fn(),guard=vi.fn(),split=vi.fn(),batch=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string;className?:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:()=>guard()}));
vi.mock("@/lib/payments/admin-payments",async orig=>({...await orig<typeof import("@/lib/payments/admin-payments")>(),adminPayments:(...a:unknown[])=>read(...a)}));
vi.mock("@/lib/payments/commission-preview",()=>({adminCommissionPreview:(...a:unknown[])=>split(...a),adminCommissionPreviews:(...a:unknown[])=>batch(...a)}));
const {default:Page}=await import("./page");
const base={counts:{all:1,attention:1,waiting:0,paid:0},validatedCents:0,matched:1,policyEnabled:false,items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-25T10:00:00Z"),state:"review_required",bookingStatus:"accepted",priceCents:3825,attempts:[{number:1,state:"review_required",cents:3825,createdAt:new Date("2026-12-23T12:00:00Z"),expiresAt:new Date("2026-12-23T12:45:00Z"),paidAt:new Date("2026-12-23T13:00:00Z"),localExpired:false}]}]};
const paid={...base,counts:{all:1,attention:0,waiting:0,paid:1},validatedCents:7000,items:[{...base.items[0],state:"paid",priceCents:7000,attempts:[{...base.items[0].attempts[0],state:"paid",cents:7000}]}]};
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");guard.mockResolvedValue("admin-fictif");read.mockResolvedValue(base);split.mockResolvedValue({state:"estimated",totalCents:7000,stripeCents:130,platformCents:344,sharerCents:1031,driverCents:5495,commissionBp:1500,platformBp:500,waitingCents:0});});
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
 it("présente une simulation privée, uniquement pour une référence exacte",async()=>{
  read.mockResolvedValueOnce(paid);
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({reference:"RV-2612-000042"})}));
  expect(split).toHaveBeenCalledWith("admin-fictif","RV-2612-000042");expect(html).toContain("Répartition simulée");expect(html).toContain("54,95");expect(html).toContain("10,31");expect(html).toContain("Aucun virement");
 });
 it("ne présente pas de montants pour une anomalie ou une lecture devenue incohérente",async()=>{
  const params={searchParams:Promise.resolve({reference:"RV-2612-000042"})};
  const html=renderToStaticMarkup(await Page(params));expect(split).not.toHaveBeenCalled();expect(html).not.toContain("54,95");
  read.mockResolvedValueOnce({...paid,items:[{...paid.items[0],priceCents:7001}]});
  const changed=renderToStaticMarkup(await Page(params));expect(changed).toContain("Dossier incohérent");expect(changed).not.toContain("54,95");
 });
 it("indique la concordance du registre sur les dossiers réglés de la page, sans virement",async()=>{
  read.mockResolvedValueOnce({...paid,items:[{...paid.items[0],bookingStatus:"completed"}]});
  batch.mockResolvedValueOnce({"RV-2612-000042":{state:"recorded",totalCents:7000,stripeCents:130,platformCents:344,sharerCents:1031,driverCents:5495,commissionBp:1500,platformBp:500,waitingCents:0}});
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"paid"})}));
  expect(batch).toHaveBeenCalledWith("admin-fictif",["RV-2612-000042"]);
  expect(html).toContain("Registre de test concordant");
  expect(html).toContain("Page affichée");
  expect(html).not.toContain("Virement effectué");
 });
 it("distingue une anomalie de montant d'un registre indisponible",async()=>{
  read.mockResolvedValueOnce({...paid,items:[{...paid.items[0],priceCents:7001}]});
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"paid"})}));
  expect(html).toContain("ne concorde pas avec le prix");expect(html).toContain("Registre à vérifier");expect(batch).not.toHaveBeenCalled();
  read.mockResolvedValueOnce(paid);batch.mockResolvedValueOnce({"RV-2612-000042":{state:"unavailable"}});
  expect(renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"paid"})}))).toContain("Contrôle du registre indisponible");
 });
 it("signale que la somme validée est globale même en recherche",async()=>{
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({reference:"RV-2612-000042"})}));
  expect(html).toContain("Tous les dossiers du pilote");
 });
 it("une panne n'affiche aucun faux total",async()=>{
  read.mockRejectedValueOnce(Error("offline"));
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));
  expect(html).toContain("Règlements indisponibles");expect(html).not.toContain("Montant TTC validé");
 });
});
