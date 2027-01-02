import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
const create=vi.fn(),origin=vi.fn();
vi.mock("@/lib/client-links",()=>({createClientInvite:(...a:unknown[])=>create(...a),revokeClientLink:vi.fn()}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:async()=>"driver"}));
vi.mock("@/lib/site-origin",()=>({siteOrigin:()=>origin()}));vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
const {inviteClientAction}=await import("./link-actions");const code="aa".repeat(24);
const form=(kind:string)=>{const f=new FormData();f.set("kind",kind);return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_PHONE_AUTH","0");origin.mockResolvedValue("https://relais-preview.vercel.app");create.mockResolvedValue({code,expiresAt:new Date("2026-12-24T11:00:00Z")});});
afterEach(()=>vi.unstubAllEnvs());
describe("lien personnel chauffeur",()=>{
 it("crée un lien vers inscription, sans e-mail ni numéro dans l’URL",async()=>{
  const result=await inviteClientAction("client",null,form("email"));expect(result?.link).toBe(`https://relais-preview.vercel.app/invitation#code=${code}&kind=email`);expect(create).toHaveBeenCalledWith("driver","client","email");
 });
 it("ne crée pas d’invitation qui pointerait vers une origine non validée",async()=>{
  origin.mockRejectedValue(Error("missing origin"));expect(await inviteClientAction("client",null,form("email"))).toMatchObject({error:expect.any(String)});expect(create).not.toHaveBeenCalled();
 });
 it("pas d’invitation SMS non utilisable ; activable seulement sur le pilote configuré",async()=>{
  expect(await inviteClientAction("client",null,form("phone"))).toMatchObject({error:expect.stringContaining("SMS")});expect(create).not.toHaveBeenCalled();
  vi.stubEnv("RELAIS_PILOT_PHONE_AUTH","1");expect((await inviteClientAction("client",null,form("phone")))?.link).toContain("kind=phone");
 });
});
