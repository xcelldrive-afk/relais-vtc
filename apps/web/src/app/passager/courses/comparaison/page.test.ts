import * as React from "react";
import {createElement,type ReactNode} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import type {PassengerPublication} from "@/lib/network-publication";
const read=vi.fn(),user=vi.fn(),review=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")},redirect:()=>{throw Error("REDIRECT")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/network-publication",()=>({getPassengerPublication:(...a:unknown[])=>read(...a),getNetworkQuoteReview:(...a:unknown[])=>review(...a)}));
vi.mock("./actions",()=>({choosePassengerQuoteAction:async()=>null,confirmPassengerQuoteAction:async()=>null,consentPassengerRepriceAction:async()=>null}));
const {default:Page}=await import("./page");
const id="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",reference="RV-2612-004200";
const base:PassengerPublication={reference,state:"open",pickup:"Gare de Nantes, accès sud",dropoff:"Aéroport Nantes Atlantique, Bouguenais",pickup_at:"2026-12-24T11:00:00Z",category:"berline",expires_at:"2026-12-23T09:30:00Z",selected_id:null,selected_at:null,items:[{id,company:"Chauffeur A fictif",total_cents:6500,available:true},{id:other,company:"Chauffeur B fictif",total_cents:7500,available:true}]};
const params={searchParams:Promise.resolve({reference})};
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"passager-fictif",emailVerified:true,email:"passager@example.test"});read.mockReset();review.mockReset();review.mockResolvedValue(null);});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("comparaison passager",()=>{
 it("affiche deux propositions TTC et aucune information financière du chauffeur",async()=>{
  read.mockResolvedValue(base);const html=renderToStaticMarkup(await Page(params));
  expect(html).toContain("65,00");expect(html).toContain("75,00");expect(html.match(/Choisir cette proposition/g)).toHaveLength(2);expect(html).not.toContain("Montant chauffeur");
  expect(read).toHaveBeenCalledWith("passager-fictif",reference);
 });
 it("l’affichage après choix ne propose pas une deuxième sélection",async()=>{
  read.mockResolvedValue({...base,selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  const html=renderToStaticMarkup(await Page(params));expect(html).toContain("Proposition choisie");expect(html).not.toContain("Choisir cette proposition");
 });
 it("montre l’avancement vérifié sans annoncer une attribution ou un prix modifié",async()=>{
  read.mockResolvedValue({...base,selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  review.mockResolvedValue({invite_id:id,company:"Chauffeur A fictif",total_cents:6500,state:"checked",owner_reviewed_at:"2026-12-23T09:11:00Z",admin_checked_at:"2026-12-23T09:12:00Z",price_changed:true,current_cents:7000});
  const html=renderToStaticMarkup(await Page(params));expect(html).toContain("Contrôle interne effectué");expect(html).toContain("Aucun chauffeur n’est engagé");expect(html).not.toContain("Nouveau devis nécessaire");expect(html).not.toContain("70,00");
 });
 it("propose l’accord définitif uniquement pour un montant éligible",async()=>{
  read.mockResolvedValue({...base,selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  const checked={invite_id:id,company:"Chauffeur A fictif",total_cents:6500,state:"checked",owner_reviewed_at:"2026-12-23T09:11:00Z",admin_checked_at:"2026-12-23T09:12:00Z"};
  review.mockResolvedValue({...checked,can_finalize:true});let html=renderToStaticMarkup(await Page(params));expect(html).toContain("Confirmer le devis de");expect(html).toContain("Aucun paiement n’est effectué");
  review.mockResolvedValue({...checked,can_finalize:false});html=renderToStaticMarkup(await Page(params));expect(html).toContain("Un nouveau devis est nécessaire");expect(html).not.toContain("Confirmer le devis de");
 });
 it("présente les deux prix TTC et un accord distinct, sans confirmer le trajet",async()=>{
  read.mockResolvedValue({...base,selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  const checked={invite_id:id,company:"Chauffeur A fictif",total_cents:6500,state:"checked",owner_reviewed_at:"2026-12-23T09:11:00Z",admin_checked_at:"2026-12-23T09:12:00Z",can_finalize:false};
  const reprice={previous_cents:7000,new_cents:6500,state:"ready",consented_at:null};
  review.mockResolvedValue({...checked,reprice});let html=renderToStaticMarkup(await Page(params));
  expect(html).toContain("70,00");expect(html).toContain("Accepter le nouveau prix");expect(html).toContain("dossier initial reste inchangé");expect(html).not.toContain("Confirmer le devis de");
  review.mockResolvedValue({...checked,reprice:{...reprice,state:"consented",consented_at:"2026-12-23T09:13:00Z"}});html=renderToStaticMarkup(await Page(params));
  expect(html).toContain("Nouveau prix accepté");expect(html).not.toContain("Accepter le nouveau prix");
  review.mockResolvedValue({...checked,reprice:{...reprice,state:"stale"}});html=renderToStaticMarkup(await Page(params));
  expect(html).not.toContain("Accepter le nouveau prix");
 });
 it("affiche le dossier de remplacement et le suivi sans prétendre qu’il est déjà attribué",async()=>{
  read.mockResolvedValue({...base,state:"closed",selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  review.mockResolvedValue({invite_id:id,company:"Chauffeur A fictif",total_cents:6500,state:"offer_pending",owner_reviewed_at:"2026-12-23T09:11:00Z",admin_checked_at:"2026-12-23T09:12:00Z",can_finalize:false,reprice:{previous_cents:7000,new_cents:6500,state:"replaced",consented_at:"2026-12-23T09:13:00Z",replacement_reference:"RV-2612-004201"}});
  const html=renderToStaticMarkup(await Page(params));expect(html).toContain("Dossier remplacé");expect(html).toContain("RV-2612-004201");expect(html).toContain("En attente du chauffeur");expect(html).not.toContain("Accepter le nouveau prix");expect(html).not.toContain("Chauffeur confirmé");
 });
 it("après l’envoi, attend l’acceptation sans afficher une offre expirée",async()=>{
  read.mockResolvedValue({...base,state:"closed",selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  const pending={invite_id:id,company:"Chauffeur A fictif",total_cents:6500,state:"offer_pending",owner_reviewed_at:"2026-12-23T09:11:00Z",admin_checked_at:"2026-12-23T09:12:00Z",consented_at:"2026-12-23T09:13:00Z",offer_expires_at:base.expires_at,can_finalize:false};
  review.mockResolvedValue(pending);let html=renderToStaticMarkup(await Page(params));expect(html).toContain("En attente du chauffeur");expect(html).not.toContain("Chauffeur confirmé");expect(html).not.toContain("Ces propositions ne sont plus actives");expect(html).not.toContain("Confirmer le devis de");
  review.mockResolvedValue({...pending,state:"offer_accepted"});html=renderToStaticMarkup(await Page(params));expect(html).toContain("Chauffeur confirmé");expect(html).not.toContain("Aucun chauffeur n’est engagé");
  review.mockResolvedValue({...pending,state:"offer_closed"});html=renderToStaticMarkup(await Page(params));expect(html).toContain("nouvelle comparaison est nécessaire");
 });
 it("ne confond pas deux sélections lues à des instants différents",async()=>{
  read.mockResolvedValue({...base,selected_id:id,selected_at:"2026-12-23T09:10:00Z"});
  review.mockResolvedValue({invite_id:other,company:"Autre chauffeur",total_cents:7500,state:"checked"});
  const html=renderToStaticMarkup(await Page(params));expect(html).not.toContain("Contrôle interne effectué");expect(html).toContain("Votre préférence est enregistrée");
 });
 it("les propositions périmées ne sont pas choisissables",async()=>{
  read.mockResolvedValue({...base,state:"expired",items:base.items.map(x=>({...x,available:false}))});
  const html=renderToStaticMarkup(await Page(params));expect(html).toContain("ne sont plus actives");expect(html).not.toContain("Choisir cette proposition");
 });
 it("un compte tiers reçoit une page introuvable",async()=>{
  read.mockResolvedValue(null);await expect(Page(params)).rejects.toThrow("NOT_FOUND");
 });
 it("pas d'identité vérifiée : aucune lecture",async()=>{
  user.mockResolvedValue({id:"passager-fictif",emailVerified:false});await expect(Page(params)).rejects.toThrow("REDIRECT");expect(read).not.toHaveBeenCalled();
 });
});
