import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";

const data=vi.hoisted(()=>vi.fn());
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:async()=>({id:"fictif",emailVerified:true})}));
vi.mock("@/lib/db",()=>({withUser:()=>data()}));
vi.mock("./actions",()=>({saveDraft:async()=>null,reviewDraft:async()=>null,respondQuote:async()=>null,saveTraveller:async()=>null}));
const {default:Page}=await import("./page");
const org="11111111-1111-4111-8111-111111111111";
const ride="22222222-2222-4222-8222-222222222222";
const other="33333333-3333-4333-8333-333333333333";
const center="44444444-4444-4444-8444-444444444444";
const base={id:ride,center_id:center,code:"DEV",date:"2026-12-01T10:00",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes",passengers:3,archived:false,past:true,approval_state:"approved",review_version:org,review_note:null,ops_sent:true,ops_seen:true,quote_amount:4500,quote_expires:"2026-11-30T12:00",quote_expired:true,quote_response:"proceed",traveller_name:"Voyageur secret",traveller_phone:"0600000000",booking_reference:"RV-2026-000001",booking_status:"completed",driver_company:"Chauffeur fictif",tracking_token:null};
const render=async(repeter?:string,sens?:string)=>{
 const search={vue:"all",repeter,sens};return renderToStaticMarkup(await Page({params:Promise.resolve({org}),searchParams:Promise.resolve(search)}));
};
const firstForm=(html:string)=>html.match(/<form\b[\s\S]*?<\/form>/)?.[0]??"";
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");data.mockResolvedValue([[{name:"Société fictive",role:"manager"}],[{id:center,code:"DEV",label:"Déplacements"}],[base,{...base,id:other,booking_status:"cancelled"}]]);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();data.mockReset()});
describe("répéter un déplacement entreprise depuis son historique",()=>{
 it("propose l’aller et le retour seulement pour une course terminée",async()=>{
  const html=await render();
  expect(html).toContain("Reprendre ce trajet");
  expect(html).toContain("Préparer le retour");
  expect(html).toContain("repeter="+ride);
  expect(html).not.toContain("repeter="+other);
 });
 it("préremplit un nouveau brouillon retour sans l'ancienne date, identité, prix ou référence",async()=>{
  const html=await render(ride,"retour"),form=firstForm(html);
  expect(form).toContain('value="Aéroport Nantes"');
  expect(form).toContain('value="Gare de Nantes"');
  expect(form.indexOf('value="Aéroport Nantes"')).toBeLessThan(form.indexOf('value="Gare de Nantes"'));
  expect(form).toContain('value="3"');
  expect(form).toContain("Créer le brouillon");
  expect(form).not.toContain("2026-12-01");
  expect(form).not.toContain("Voyageur secret");
  expect(form).not.toContain("0600000000");
  expect(form).not.toContain("RV-2026-000001");
  expect(form).not.toContain("45,00");
 });
 it("ne préremplit pas depuis une course inaccessible ou non terminée",async()=>{
  for(const src of [org,other]){
   const html=await render(src,"aller"),form=firstForm(html);
   expect(html).toContain("Ce trajet n’est pas disponible dans votre historique");
   expect(form).not.toContain('value="Gare de Nantes"');
   expect(form).not.toContain('value="Aéroport Nantes"');
  }
 });
});