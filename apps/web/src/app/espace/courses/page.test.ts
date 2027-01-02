import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BookingSummary } from "@/lib/bookings/list";
const guard=vi.fn(), read=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:React.ReactNode;href:string})=>React.createElement("a",{href,...rest},children)}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));
vi.mock("@/lib/bookings/reference",()=>({normalizeBookingReference:vi.fn(),findDriverBookingByReference:vi.fn()}));
vi.mock("@/lib/db",()=>({withUser:()=>{throw Error("unexpected database")}}));
vi.mock("@/lib/bookings/list",async importOriginal=>{
 const original=await importOriginal<typeof import("@/lib/bookings/list")>();
 return {...original,listBookingsView:(...a:unknown[])=>read(...a)};
});
const {default:Page}=await import("./page");
const D="11111111-1111-4111-8111-111111111111";
const own:BookingSummary={id:"owned",reference:"RV-1",pickupAt:new Date("2026-12-17T18:00:00Z"),pickupAddress:"Nantes",dropoffAddress:"Aéroport",clientName:null,status:"completed",totalCents:3700,isOwner:true,platform:"sixt_ride",platformRef:"SIXT-123"};
const colleague:BookingSummary={...own,id:"colleague",reference:"RV-2",isOwner:false,platform:"trip_com",platformRef:"SECRET-REF"};
type Search={vue?:string; q?:string; page?:string; plateforme?:string|string[]};
async function html(search:Search={}){
 const root=Page({searchParams:Promise.resolve(search)}) as React.ReactElement<{children:React.ReactNode}>;
 const suspense=React.Children.toArray(root.props.children).find(e=>React.isValidElement(e)&&e.type===React.Suspense) as React.ReactElement<{children:React.ReactElement<{searchParams:Promise<Search>}>}>;
 const child=suspense.props.children;
 const render=child.type as (props:typeof child.props)=>Promise<React.ReactElement>;
 return renderToStaticMarkup(await render(child.props));
}
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");guard.mockResolvedValue(D);read.mockResolvedValue({items:[own],hasMore:true});});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("filtre précis, toutes les sources, pagination et recherche externe",async()=>{
 const output=await html({vue:"passees",plateforme:"sixt_ride",q:"SIXT",page:"2"});
 expect(read).toHaveBeenCalledWith(D,{view:"passees",queue:"tout",q:"SIXT",page:2,platform:"sixt_ride"},expect.any(Date));
 expect(output).toContain('name="plateforme"');
 expect(output).toContain('value="sixt_ride" selected=""');
 expect(output).toContain('value="jamtransfer"');
 expect(output).toContain("SIXT-123");
 expect(output).toContain("page=3&amp;plateforme=sixt_ride");
 expect(output).not.toContain('name="page"');
});
it("une référence externe collègue ne figure jamais dans les lignes",async()=>{
 read.mockResolvedValue({items:[own,colleague],hasMore:false});
 const output=await html({vue:"passees"});
 expect(output).toContain("SIXT-123");
 expect(output).not.toContain("SECRET-REF");
 expect(output).not.toContain("Réf. opérateur : SECRET-REF");
});
it("filtre ambigu : message avec reset sans lecture",async()=>{
 const output=await html({plateforme:["sixt_ride","trip_com"]});
 expect(output).toContain("Filtre plateforme invalide");
 expect(output).toContain("Réinitialiser le filtre");
 expect(read).not.toHaveBeenCalled();
});
it("respect de la session et désactivation de l'interface hors pilote",async()=>{
 guard.mockRejectedValueOnce(Error("NOAUTH"));await expect(html()).rejects.toThrow("NOAUTH");
 expect(read).not.toHaveBeenCalled();
 vi.stubEnv("RELAIS_PILOT","0");
 const output=await html({plateforme:"sixt_ride",vue:"passees"});
 expect(read).toHaveBeenLastCalledWith(D,expect.objectContaining({platform:"all"}),expect.any(Date));
 expect(output).not.toContain('name="plateforme"');
 expect(output).not.toContain("SIXT-123");
});
