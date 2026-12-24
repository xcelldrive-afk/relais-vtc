import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";

const user=vi.fn(),route=vi.fn(),link=vi.fn(),driver=vi.fn(),form=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/passenger-bookings",()=>({repeatPassengerRoute:(...a:unknown[])=>route(...a)}));
vi.mock("@/lib/client-links",()=>({passengerClientLink:(...a:unknown[])=>link(...a)}));
vi.mock("@/lib/public-booking",()=>({getPublicDriver:(...a:unknown[])=>driver(...a)}));
vi.mock("@/app/[slug]/request-form",()=>({RequestForm:(props:unknown)=>{form(props);return createElement("div",null,"Formulaire de demande");}}));
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:(url:string)=>{throw Error("REDIRECT:"+url)}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
const params=Promise.resolve({reference:"RV-2612-000042",page:"2",sens:"retour"});

beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubGlobal("React",React);
  user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});
  route.mockResolvedValue({from:"Gare de Nantes",to:"Aéroport Nantes Atlantique"});
  link.mockResolvedValue({slug:"chauffeur-actuel",company:"Chauffeur actuel"});
  driver.mockResolvedValue({slug:"chauffeur-actuel",company:"Chauffeur actuel",seats:4,options:{},vehicleLabel:"Berline"});
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("reprendre une réservation",()=>{
  it("réutilise les seuls textes du trajet et les coordonnées vérifiées de la session, avec le référent actuel",async()=>{
    const {default:Page}=await import("./page");
    const html=renderToStaticMarkup(await Page({searchParams:params}));
    expect(route).toHaveBeenCalledWith("passenger",await params);
    expect(link).toHaveBeenCalledWith("passenger");
    expect(driver).toHaveBeenCalledWith("chauffeur-actuel");
    expect(form).toHaveBeenCalledWith({slug:"chauffeur-actuel",seats:4,options:{},vehicle:"Berline",pilot:true,accountBooking:true,initialRoute:{from:"Gare de Nantes",to:"Aéroport Nantes Atlantique"},initialContact:{clientName:"",email:"passager@example.test",phone:""}});
    expect(html).toContain("nouvelle date");expect(html).toContain("prix recalculé");expect(html).toContain("Chauffeur actuel");
  });
  it("ne préremplit pas un email non vérifié lorsque seul le téléphone est vérifié",async()=>{
    user.mockResolvedValue({id:"passenger",name:"Camille Test",emailVerified:false,email:"unverified@example.test",verifiedPhone:"+33612345678"});
    const {default:Page}=await import("./page");
    renderToStaticMarkup(await Page({searchParams:params}));
    expect(form).toHaveBeenCalledWith(expect.objectContaining({initialContact:{clientName:"Camille Test",email:"",phone:"+33612345678"}}));
  });
  it("n’accède pas à l’historique si l’identité n’est pas vérifiée",async()=>{
    user.mockResolvedValue({id:"unverified",emailVerified:false,email:"user@example.test"});
    const {default:Page}=await import("./page");
    await expect(Page({searchParams:params})).rejects.toThrow("REDIRECT:/passager");
    expect(route).not.toHaveBeenCalled();expect(link).not.toHaveBeenCalled();
  });
  it("ne lit rien hors pilote",async()=>{
    vi.stubEnv("RELAIS_PILOT","0");vi.stubEnv("VERCEL_GIT_COMMIT_REF","");
    const {default:Page}=await import("./page");
    await expect(Page({searchParams:params})).rejects.toThrow("NOT_FOUND");
    expect(user).not.toHaveBeenCalled();
  });
  it("n’affiche aucun formulaire si le rattachement a disparu",async()=>{
    link.mockResolvedValue(null);
    const {default:Page}=await import("./page");
    const html=renderToStaticMarkup(await Page({searchParams:params}));
    expect(html).toContain("chauffeur référent");
    expect(form).not.toHaveBeenCalled();expect(driver).not.toHaveBeenCalled();
  });
  it("ne révèle rien pour une course inaccessible ou périmée",async()=>{
    route.mockResolvedValue(null);
    const {default:Page}=await import("./page");
    const html=renderToStaticMarkup(await Page({searchParams:params}));
    expect(html).toContain("Trajet indisponible");
    expect(form).not.toHaveBeenCalled();expect(driver).not.toHaveBeenCalled();
  });
});
