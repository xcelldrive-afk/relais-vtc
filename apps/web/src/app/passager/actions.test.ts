import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
const user=vi.fn(),preview=vi.fn(),claim=vi.fn(),unlink=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/client-links",()=>({previewClientInvite:(...a:unknown[])=>preview(...a),claimClientInvite:(...a:unknown[])=>claim(...a),unlinkPassengerClient:(...a:unknown[])=>unlink(...a)}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw new Error("REDIRECT:"+url);}}));
const { previewLinkAction, confirmLinkAction, unlinkLinkAction }=await import("./actions");
const f=(confirm=false)=>{const a=new FormData();a.set("code","ab".repeat(24));a.set("email","forged@example.test");if(confirm)a.set("consent","yes");return a;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"passenger",email:"verified@example.test",emailVerified:true});});
afterEach(()=>vi.unstubAllEnvs());
describe("rattachement volontaire",()=>{
  it("utilise le mail vérifié de session, pas le formulaire",async()=>{
    preview.mockResolvedValue("Société A");
    expect(await previewLinkAction(null,f())).toMatchObject({company:"Société A"});
    expect(preview).toHaveBeenCalledWith("passenger","ab".repeat(24),"verified@example.test");
  });
  it("compte uniquement SMS : ne transmet que le téléphone vérifié", async()=>{
    user.mockResolvedValue({id:"passenger",email:"temporary@example.test",emailVerified:false,verifiedPhone:"+33600000001"});
    preview.mockResolvedValue("Société A");
    expect(await previewLinkAction(null,f())).toMatchObject({company:"Société A"});
    expect(preview).toHaveBeenCalledWith("passenger","ab".repeat(24),null,"+33600000001");
    claim.mockResolvedValue("linked");
    await expect(confirmLinkAction(null,f(true))).rejects.toThrow("REDIRECT:/passager");
    expect(claim).toHaveBeenCalledWith("passenger","ab".repeat(24),null,"+33600000001");
  });
  it("compte non vérifié : aucun appel à la base",async()=>{
    user.mockResolvedValue({id:"passenger",email:"verified@example.test",emailVerified:false});
    expect(await previewLinkAction(null,f())).toMatchObject({error:expect.any(String)});
    expect(await confirmLinkAction(null,f(true))).toMatchObject({error:expect.any(String)});
    expect(preview).not.toHaveBeenCalled();expect(claim).not.toHaveBeenCalled();
  });
  it("sans consentement explicite : pas de rattachement",async()=>{
    expect(await confirmLinkAction(null,f())).toMatchObject({error:expect.any(String)});
    expect(claim).not.toHaveBeenCalled();
  });
  it("consentement : rattache et retourne vers le compte",async()=>{
    claim.mockResolvedValue("linked");
    await expect(confirmLinkAction(null,f(true))).rejects.toThrow("REDIRECT:/passager");
    expect(claim).toHaveBeenCalledWith("passenger","ab".repeat(24),"verified@example.test");
  });
  it("ne dissocie pas sans confirmation",async()=>{
    expect(await unlinkLinkAction(null,f())).toMatchObject({error:expect.any(String)});
    expect(unlink).not.toHaveBeenCalled();
  });
});
