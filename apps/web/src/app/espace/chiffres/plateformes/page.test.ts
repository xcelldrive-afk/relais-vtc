import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
import { lastMonths } from "@/lib/stats";
const db=createFakeDb(),guard=vi.fn(),D="11111111-1111-4111-8111-111111111111";
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:React.ReactNode;href:string})=>React.createElement("a",{href,...rest},children)}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));
const {default:Page}=await import("./page");
const fixture={platform:"sixt_ride",completed:"1",open:"2",cancelled:"1",no_show:"1",missing_amount:"0",net_cents:"3755",platform_ref:"SECRET-HIDDEN"};
async function html(mois?:string|string[]){return renderToStaticMarkup(await Page({searchParams:Promise.resolve({mois})}));}
beforeEach(()=>{db.reset();guard.mockReset();guard.mockResolvedValue(D);vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("opérateur, historique, statut des montants et lien CSV au mois exact",async()=>{
 const m=lastMonths()[0]!;
 db.replies.push([[fixture]]);
 const output=await html(m);
 expect(output).toContain("SIXT ride");expect(output).toContain("37,55");
 expect(output).toContain("Aucun encaissement confirmé");
 expect(output).toContain("/espace/chiffres/plateformes/export?mois="+m);
 expect(output).not.toContain("SECRET-HIDDEN");
 expect(db.calls[0]?.userId).toBe(D);
});
it("total incomplet, et mois invalide sans requête",async()=>{
 db.replies.push([[{...fixture,missing_amount:"1",net_cents:"0"}]]);
 expect(await html()).toContain("Le total est incomplet");
 db.reset();expect(await html(["2027-01","2026-12"])).toContain("Mois invalide");
 expect(db.calls).toHaveLength(0);
});
it("panne distincte du mois vide, pas d'export en cas de panne",async()=>{
 db.replies.push(new Error("offline"));
 const failed=await html();expect(failed).toContain("Relevé momentanément indisponible");expect(failed).not.toContain("Télécharger le CSV");
 db.replies.push([[]]);expect(await html()).toContain("Aucune course de plateforme enregistrée pour ce mois");
});
it("hors pilote et sans session, aucun accès",async()=>{
 guard.mockRejectedValueOnce(Error("NOAUTH"));await expect(html()).rejects.toThrow("NOAUTH");
 vi.stubEnv("RELAIS_PILOT","0");await expect(html()).rejects.toThrow("NOT_FOUND");
 expect(db.calls).toHaveLength(0);
});
