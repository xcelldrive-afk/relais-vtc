import * as React from "react";import {createElement,type ReactNode} from "react";import {renderToStaticMarkup} from "react-dom/server";import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
const user=vi.fn(),link=vi.fn(),pending=vi.fn(),preview=vi.fn(),driver=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url)},notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/link",()=>({default:({children,href}:{children:ReactNode;href:string})=>createElement("a",{href},children)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));vi.mock("@/lib/client-links",()=>({passengerClientLink:()=>link(),previewClientInvite:(...a:unknown[])=>preview(...a)}));vi.mock("@/lib/pending-client-invite",()=>({readPendingClientInvite:()=>pending()}));vi.mock("@/lib/public-booking",()=>({getPublicDriver:()=>driver()}));
vi.mock("./actions",()=>({confirmLinkAction:async()=>null,previewLinkAction:async()=>null,unlinkLinkAction:async()=>null,confirmPendingInvitationAction:async()=>null,dismissPendingInvitationAction:async()=>null,changeInvitationAccountAction:async()=>null}));
const {default:Page}=await import("./page");const code="ab".repeat(24);
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"verified-user",email:"client@example.test",emailVerified:true});link.mockResolvedValue(null);pending.mockResolvedValue({code,kind:"email"});preview.mockResolvedValue("Chauffeur fictif");driver.mockResolvedValue({slug:"test"});});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe("inscription via invitation",()=>{
 it("retrouve le chauffeur après vérification, sans demander de ressaisir le code ni l’exposer",async()=>{
  const html=renderToStaticMarkup(await Page());expect(preview).toHaveBeenCalledWith("verified-user",code,"client@example.test");expect(html).toContain("Chauffeur fictif");expect(html).toContain("Terminer mon inscription");expect(html).not.toContain(code);expect(html).not.toContain("Installer Relais VTC");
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
