import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";

const data=vi.hoisted(()=>vi.fn());
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:async()=> "11111111-1111-4111-8111-111111111111"}));
vi.mock("@/lib/db",()=>({withUser:(_id:string,build:(sql:(s:TemplateStringsArray,...values:unknown[])=>{sql:string;values:unknown[]})=>unknown)=>data(build((s:TemplateStringsArray,...values:unknown[])=>({sql:s.join("?"),values})))}));
vi.mock("./request-summary",()=>({RequestSummary:({request}:{request:{company:string}})=>createElement("p",{},request.company)}));
vi.mock("./form",()=>({PublishForm:()=>null,QuoteForm:()=>null,SeenForm:()=>null}));
vi.mock("./book-form",()=>({BookForm:()=>null}));
const {default:Page}=await import("./page");
const row={id:"22222222-2222-4222-8222-222222222222",org:"33333333-3333-4333-8333-333333333333",company:"Société fictive",center:"OPS",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes",date:"2027-01-03T10:00",passengers:2,past:false,seen:false,traveller:null,booking:null,quote:null,group:"action"};
const render=async(search:Record<string,string|string[]>={})=>renderToStaticMarkup(await Page({searchParams:Promise.resolve(search)}));
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");data.mockResolvedValue([[{data:{rows:[row],counts:{all:103,action:101,waiting:1,history:1},page:2}}]])});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();data.mockReset()});
describe("file administrative entreprise paginée",()=>{
 it("utilise la recherche et la page côté serveur, indique les compteurs globaux et préserve le filtre dans la navigation",async()=>{
  const html=await render({vue:"action",q:" Nantes ",page:"2"});
  expect(data.mock.calls[0]?.[0]?.[0]).toMatchObject({sql:expect.stringContaining("admin_business_ops_queue_page"),values:["action","Nantes",2]});
  expect(html).toContain("Société fictive");
  expect(html).toContain("Page 2 sur 3");
  expect(html).toContain("101");
  expect(html).toContain("q=Nantes");
  expect(html).toContain("page=3");
  expect(html).toContain('role="search"');
 });
 it("normalise les paramètres ambigus et interdit la lecture non bornée",async()=>{
  await render({vue:["action","history"],q:["A","B"],page:"-2"});
  expect(data.mock.calls[0]?.[0]?.[0].values).toEqual(["all","",1]);
 });
 it("conserve l’ancienne file uniquement si la migration est absente, sans simuler une recherche globale",async()=>{
  data.mockRejectedValueOnce({code:"42883"}).mockResolvedValueOnce([[{data:[row]}]]);
  const html=await render({q:"Nantes"});
  expect(html).toContain("Société fictive");
  expect(html).toContain("Recherche globale indisponible");
  expect(html).not.toContain('role="search"');
  expect(data).toHaveBeenCalledTimes(2);
 });
 it("une panne de base n’est pas assimilée à une migration absente",async()=>{
  data.mockReset();data.mockRejectedValue({code:"08006"});
  const html=await render();
  expect(html).toContain("Impossible de charger la file pour le moment");
  expect(data).toHaveBeenCalledTimes(1);
 });
});
