import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const bookings=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:async()=>({id:"passenger",emailVerified:true,email:"passager@example.test"})}));
vi.mock("@/lib/payments/required-payment-server",()=>({pilotPaymentStates:async()=>({})}));
vi.mock("@/lib/passenger-bookings",async orig=>({...await orig<typeof import("@/lib/passenger-bookings")>(),passengerBookings:()=>bookings()}));
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const {default:Page}=await import("./page");
const base={reference:"RV-2710-100001",pickupAt:new Date("2030-01-03T11:00:00Z"),pickup:"Départ fictif",dropoff:"Arrivée fictive",company:"Référent fictif",status:"draft"};
beforeEach(()=>{vi.stubEnv("RELAIS_PILOT","1");vi.stubGlobal("React",React);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
async function render(item:typeof base&{replacementReference?:string},view?:string){
 bookings.mockResolvedValue({counts:{upcoming:1,past:0},items:[item]});
 return renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:view})}));
}
describe("gestion d'une réservation",()=>{
 it("propose une demande de changement même sans lien de suivi",async()=>{
  const html=await render(base);
  expect(html).toContain("/passager/courses/gestion?reference=RV-2710-100001");
  expect(html).toContain("Modifier ou annuler");
  expect(html).not.toContain("D%C3%A9part");
 });
 it("ne propose aucune demande pour une course close, active ou remplacée",async()=>{
  for(const item of [{...base,status:"completed"},{...base,status:"on_board"},{...base,replacementReference:"RV-2710-100002"}])expect(await render(item)).not.toContain("/passager/courses/gestion");
 });
});
