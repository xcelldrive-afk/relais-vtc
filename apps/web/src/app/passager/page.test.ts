import {createHash} from "node:crypto";
import * as React from "react";import {createElement,type ReactNode} from "react";import {renderToStaticMarkup} from "react-dom/server";import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
const user=vi.fn(),link=vi.fn(),pending=vi.fn(),preview=vi.fn(),driver=vi.fn(),bookings=vi.fn(),payments=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url)},notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/passenger-bookings",()=>({passengerBookings:(...a:unknown[])=>bookings(...a)}));
vi.mock("@/lib/payments/required-payment-server",()=>({pilotPaymentStates:(...a:unknown[])=>payments(...a)}));vi.mock("@/lib/client-links",()=>({passengerClientLink:()=>link(),previewClientInvite:(...a:unknown[])=>preview(...a)}));vi.mock("@/lib/pending-client-invite",async importOriginal=>({...await importOriginal<typeof import("@/lib/pending-client-invite")>(),readPendingClientInvite:()=>pending()}));vi.mock("@/lib/public-booking",()=>({getPublicDriver:()=>driver()}));
vi.mock("./actions",()=>({confirmLinkAction:async()=>null,previewLinkAction:async()=>null,unlinkLinkAction:async()=>null,confirmPendingInvitationAction:async()=>null,dismissPendingInvitationAction:async()=>null,changeInvitationAccountAction:async()=>null}));
const {default:Page}=await import("./page");const code="ab".repeat(24);
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"verified-user",email:"client@example.test",emailVerified:true});link.mockResolvedValue(null);pending.mockResolvedValue({code,kind:"email"});preview.mockResolvedValue("Chauffeur fictif");driver.mockResolvedValue({slug:"test"});bookings.mockResolvedValue({counts:{upcoming:0,past:0},items:[]});payments.mockResolvedValue({});});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("inscription via invitation",()=>{
 it("retrouve le chauffeur après vérification, sans demander de ressaisir le code ni l’exposer",async()=>{
  const html=renderToStaticMarkup(await Page());expect(preview).toHaveBeenCalledWith("verified-user",code,"client@example.test");expect(html).toContain("Chauffeur fictif");expect(html).toContain("Terminer mon inscription");expect(html).not.toContain(code);expect(html).toContain('name="invitationReference"');expect(html).toContain(createHash("sha256").update(`email.${code}`).digest("hex"));expect(html).not.toContain("Installer Relais VTC");
 });
 it("ne révèle aucun chauffeur à un compte non vérifié",async()=>{
  user.mockResolvedValue({id:"other",email:"other@example.test",emailVerified:false});const html=renderToStaticMarkup(await Page());expect(preview).not.toHaveBeenCalled();expect(html).not.toContain("Chauffeur fictif");expect(html).not.toContain("Terminer mon inscription");
 });
 it("affiche le choix d’installation après le rattachement, pas de nouveau consentement",async()=>{
  link.mockResolvedValue({company:"Chauffeur fictif",slug:"test"});pending.mockResolvedValue(null);const html=renderToStaticMarkup(await Page());expect(html).toContain("Compte rattaché");expect(html).toContain("Installer Relais VTC");expect(html).toContain("Ordinateur");expect(html).not.toContain("Terminer mon inscription");
 });
 it("un lien invalide affiche un changement de compte, jamais un rattachement fictif",async()=>{
  preview.mockResolvedValue(null);const html=renderToStaticMarkup(await Page());expect(html).toContain("Invitation à vérifier");expect(html).toContain("Utiliser un autre compte");expect(html).not.toContain("Terminer mon inscription");
 });
});

describe("tableau de bord passager",()=>{
  const ref="RV-2612-000042",token="a".repeat(24);
  const ride={reference:ref,status:"confirmed",pickupAt:new Date("2030-01-03T11:00:00Z"),pickup:"Gare de Nantes",dropoff:"Aéroport Nantes Atlantique",company:"Chauffeur fictif",trackingHref:"/suivi/"+token};
  beforeEach(()=>{pending.mockResolvedValue(null);link.mockResolvedValue({company:"Chauffeur fictif",slug:"test"});});
  it("affiche la prochaine course et son suivi privé sous l’identité vérifiée",async()=>{
    bookings.mockResolvedValue({counts:{upcoming:1,past:2},items:[ride]});
    payments.mockResolvedValue({[ref]:"not_required"});
    const html=renderToStaticMarkup(await Page());
    expect(bookings).toHaveBeenCalledWith("verified-user","upcoming",1);
    expect(payments).toHaveBeenCalledWith("verified-user",[ref]);
    expect(html).toContain("Prochaine course");expect(html).toContain(ride.pickup);expect(html).toContain(ride.dropoff);
    expect(html).toContain("/suivi/"+token);expect(html).toContain("Historique");
  });
  it("privilégie une course en cours sur la prochaine réservation",async()=>{
    bookings.mockResolvedValue({counts:{upcoming:2,past:0},items:[ride,{...ride,reference:"RV-2612-000043",status:"on_board",pickup:"Départ en cours",pickupAt:new Date("2026-12-24T11:00:00Z")} ]});
    payments.mockResolvedValue({});
    const html=renderToStaticMarkup(await Page());
    expect(html).toContain("Course en cours");expect(html).toContain("Départ en cours");expect(html).toContain("À bord");
  });
  it("ne présente pas une recherche de chauffeur réseau comme une réservation attribuée",async()=>{
    bookings.mockResolvedValue({counts:{upcoming:1,past:0},items:[{...ride,networkRequested:true,networkPending:true}]});
    payments.mockResolvedValue({[ref]:"not_required"});
    const html=renderToStaticMarkup(await Page());
    expect(html).toContain("Recherche de chauffeur");expect(html).toContain("/passager/courses/comparaison?reference="+ref);expect(html).not.toContain("Course confirmée");
  });
  it("ne présente pas l’acceptation comme confirmée lorsque le règlement est requis ou indisponible",async()=>{
    bookings.mockResolvedValue({counts:{upcoming:1,past:0},items:[{...ride,status:"accepted"}]});
    payments.mockResolvedValue({[ref]:"required"});
    let html=renderToStaticMarkup(await Page());expect(html).toContain("En attente de règlement");expect(html).not.toContain("Course confirmée");expect(html).not.toContain("/passager/courses/paiement?");
    payments.mockResolvedValue({});
    html=renderToStaticMarkup(await Page());expect(html).toContain("Validation indisponible");expect(html).not.toContain("Course confirmée");
  });
  it("préserve l’accès aux réservations lors d’une panne de lecture et ne fabrique pas une liste vide",async()=>{
    bookings.mockRejectedValue(Error("db"));const html=renderToStaticMarkup(await Page());
    expect(html).toContain("Réservations momentanément indisponibles");expect(html).not.toContain("Aucune course à venir");expect(html).toContain("/passager/courses");
  });
  it("ne lit aucune réservation ni paiement pour un compte non vérifié",async()=>{
    user.mockResolvedValue({id:"unverified",email:"other@example.test",emailVerified:false});await Page();
    expect(bookings).not.toHaveBeenCalled();expect(payments).not.toHaveBeenCalled();
  });
  it("conserve l’accès aux anciennes réservations même après détachement du référent",async()=>{
    link.mockResolvedValue(null);bookings.mockResolvedValue({counts:{upcoming:1,past:1},items:[ride]});payments.mockResolvedValue({[ref]:"not_required"});
    const html=renderToStaticMarkup(await Page());expect(html).toContain("Suivre cette course");expect(html).toContain("/suivi/"+token);
  });
  it("ne fait aucun appel de règlement pour un historique sans prochaine course",async()=>{
    bookings.mockResolvedValue({counts:{upcoming:0,past:3},items:[]});
    const html=renderToStaticMarkup(await Page());expect(html).toContain("Aucune course à venir");expect(payments).not.toHaveBeenCalled();
  });
});
