import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const user=vi.fn(),bookings=vi.fn(),payments=vi.fn(),seriesReceipt=vi.fn();
vi.mock("@/lib/bookings/passenger-series-receipt",()=>({readPassengerSeriesReceipt:(...a:unknown[])=>seriesReceipt(...a)}));
vi.mock("@/lib/payments/required-payment-server",()=>({pilotPaymentStates:(...args:unknown[])=>payments(...args)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/passenger-bookings",async orig=>({...await orig<typeof import("@/lib/passenger-bookings")>(),passengerBookings:(...a:unknown[])=>bookings(...a)}));
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:(url:string)=>{throw Error("REDIRECT:"+url)}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const {default:Page}=await import("./page");
const params=Promise.resolve({});
beforeEach(()=>{vi.clearAllMocks();seriesReceipt.mockResolvedValue(null);payments.mockResolvedValue({});vi.stubEnv("RELAIS_PILOT","1");vi.stubGlobal("React",React);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("écran historique passager",()=>{
  it("sans identité vérifiée : aucune lecture",async()=>{
    user.mockResolvedValue({id:"unverified",email:"email@example.test",emailVerified:false});
    await expect(Page({searchParams:params})).rejects.toThrow("REDIRECT:/passager");
    expect(bookings).not.toHaveBeenCalled();
  });
  it("distingue l’ancien dossier remplacé d’une annulation ordinaire",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});
    bookings.mockResolvedValue({counts:{upcoming:1,past:1},items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Gare",dropoff:"Aéroport",company:"Chauffeur fictif",status:"cancelled",replacementReference:"RV-2612-000043",networkRequested:true,trackingHref:"/suivi/"+"a".repeat(24)}]});
    const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"past"})}));
    expect(html).toContain("Dossier remplacé");expect(html).toContain("RV-2612-000043");expect(html).toContain("Voir le remplacement");
  });
  it("acceptation sans règlement : ne confirme pas la course",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});
    bookings.mockResolvedValue({counts:{upcoming:1,past:0},items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Gare",dropoff:"Aéroport",company:"Chauffeur fictif",status:"accepted"}]});
    payments.mockResolvedValue({"RV-2612-000042":"required"});
    expect(renderToStaticMarkup(await Page({searchParams:params}))).toContain("En attente de règlement");
    expect(payments).toHaveBeenCalledWith("passenger",["RV-2612-000042"]);
  });
  it("session téléphone vérifiée : affiche la demande et le suivi privé",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:false,verifiedPhone:"+33600000001"});
    bookings.mockResolvedValue({counts:{upcoming:1,past:0},items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Gare",dropoff:"Aéroport",company:"Chauffeur fictif",status:"draft",trackingHref:"/suivi/"+"a".repeat(24)}]});
    const html=renderToStaticMarkup(await Page({searchParams:params}));
    expect(bookings).toHaveBeenCalledWith("passenger","upcoming",1);
    expect(html).toContain("Demande reçue");expect(html).toContain("/suivi/"+"a".repeat(24));expect(html).toContain("pas encore une réservation confirmée");
  });
});

describe("reprise depuis une course terminée",()=>{
  it("propose l’aller et le retour, sans exposer les adresses dans les liens",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});
    bookings.mockResolvedValue({counts:{upcoming:0,past:1},items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Adresse privée de départ",dropoff:"Adresse privée d’arrivée",company:"Chauffeur fictif",status:"completed"}]});
    const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"past",page:"2"})}));
    expect(html).toContain("Réserver à nouveau");
    expect(html).toContain("Réserver le retour");
    expect(html).toContain("/passager/courses/reprendre?reference=RV-2612-000042&amp;page=2");
    expect(html).toContain("sens=retour");
    expect(html).toContain("Télécharger le récapitulatif PDF");
    expect(html).toContain("/passager/courses/recapitulatif?reference=RV-2612-000042&amp;page=2");
    expect(html).not.toContain("Adresse%20priv");
  });
  it("ne propose pas de reprise pour un dossier actif ou remplacé",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});
    bookings.mockResolvedValue({counts:{upcoming:1,past:1},items:[{reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Gare",dropoff:"Aéroport",company:"Chauffeur fictif",status:"cancelled",replacementReference:"RV-2612-000043"}]});
    const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({vue:"past"})}));
    expect(html).not.toContain("Réserver à nouveau");
    expect(html).not.toContain("Télécharger le récapitulatif PDF");
  });
});

describe("reçu de réservations répétées vérifié",()=>{
 const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
 beforeEach(()=>{user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});bookings.mockResolvedValue({counts:{upcoming:0,past:0},items:[]});});
 it("un ancien paramètre numérique forgé ne prouve aucune réservation",async()=>{
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({serie:"12-12"})}));
  expect(html).not.toContain("Vos 12 courses sont enregistrées");
  expect(html).not.toContain("Toutes sont confirmées");
  expect(html).toContain("Aucune demande à venir");
 });
 it("affiche uniquement le nombre lu dans le reçu du compte",async()=>{
  seriesReceipt.mockResolvedValue({count:3});
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({serie:id})}));
  expect(seriesReceipt).toHaveBeenCalledWith("passenger",id);
  expect(html).toContain("3 dossiers de cette série ont été enregistrés");
  expect(html).toContain("états actuels");
  expect(html).not.toContain("Toutes sont confirmées");
 });
 it("pas de reçu ou panne : la liste reste accessible sans confirmation inventée",async()=>{
  seriesReceipt.mockResolvedValue(null);
  expect(renderToStaticMarkup(await Page({searchParams:Promise.resolve({serie:id})}))).not.toContain("dossiers de cette série");
  seriesReceipt.mockRejectedValueOnce(Error("offline"));
  expect(renderToStaticMarkup(await Page({searchParams:Promise.resolve({serie:id})}))).not.toContain("dossiers de cette série");
 });
});
