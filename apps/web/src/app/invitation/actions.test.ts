import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const user=vi.fn(),set=vi.fn(),get=vi.fn(),del=vi.fn(),claim=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/client-links",()=>({claimClientInvite:(...a:unknown[])=>claim(...a),previewClientInvite:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({set,get,delete:del})}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url)}}));
const code="ab".repeat(24);
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("VERCEL_ENV","preview");user.mockResolvedValue(null);get.mockReturnValue({value:`email.${code}`});});
afterEach(()=>vi.unstubAllEnvs());
describe("transmission privée de l’invitation",()=>{
 it("conserve le code dans un cookie HttpOnly et envoie vers la création de compte",async()=>{
  const {beginClientInvitationAction}=await import("./actions");
  expect(await beginClientInvitationAction({code,kind:"email"})).toEqual({destination:"/inscription?espace=passager"});
  expect(set).toHaveBeenCalledWith(expect.any(String),`email.${code}`,expect.objectContaining({httpOnly:true,sameSite:"lax",secure:true,maxAge:86400,path:"/"}));
 });
 it("lien invalide : pas de cookie, pas de création de compte",async()=>{
  const {beginClientInvitationAction}=await import("./actions");
  expect(await beginClientInvitationAction({code:"bad",kind:"email"})).toMatchObject({error:expect.any(String)});expect(set).not.toHaveBeenCalled();
 });
 it("compte déjà vérifié : reprend l’espace passager sans créer un doublon",async()=>{
  const {beginClientInvitationAction}=await import("./actions");
  user.mockResolvedValue({id:"verified",email:"client@example.test",emailVerified:true});
  expect(await beginClientInvitationAction({code,kind:"phone"})).toEqual({destination:"/passager"});
 });
 it("l’invitation ne rattache jamais un compte non vérifié ou sans consentement",async()=>{
  const {confirmPendingInvitationAction}=await import("@/app/passager/actions");
  const f=new FormData();f.set("consent","yes");f.set("code","ff".repeat(24));
  expect(await confirmPendingInvitationAction(null,f)).toMatchObject({error:expect.any(String)});expect(claim).not.toHaveBeenCalled();
  user.mockResolvedValue({id:"verified",email:"client@example.test",emailVerified:true});
  expect(await confirmPendingInvitationAction(null,new FormData())).toMatchObject({error:expect.any(String)});expect(claim).not.toHaveBeenCalled();
  claim.mockResolvedValue("linked");await expect(confirmPendingInvitationAction(null,f)).rejects.toThrow("REDIRECT:/passager");
  expect(claim).toHaveBeenCalledWith("verified",code,"client@example.test");expect(del).toHaveBeenCalled();
 });
 it("un contact non conforme ne consomme pas l’invitation",async()=>{
  const {confirmPendingInvitationAction}=await import("@/app/passager/actions");
  user.mockResolvedValue({id:"verified",email:"other@example.test",emailVerified:true});claim.mockResolvedValue("invalid");
  const f=new FormData();f.set("consent","yes");expect(await confirmPendingInvitationAction(null,f)).toMatchObject({error:expect.any(String)});expect(del).not.toHaveBeenCalled();
 });
});
