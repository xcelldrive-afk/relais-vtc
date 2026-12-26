import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
const send=vi.fn(),verify=vi.fn(),user=vi.fn();
vi.mock("@/lib/neon-auth",()=>({getAuth:()=>({phoneNumber:{sendOtp:send,verify}})}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("next/headers",()=>({headers:async()=>new Headers({"x-forwarded-for":"203.0.113.1"})}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url);}}));
const { requestPhoneOtp, verifyPhoneOtp }=await import("./actions");
const f=(phone="06 00 00 00 01",code="123456")=>{const d=new FormData();d.set("phone",phone);d.set("code",code);return d;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_PHONE_AUTH","1");user.mockResolvedValue(null);send.mockResolvedValue({data:{status:true},error:null});verify.mockResolvedValue({data:{status:true},error:null});});
afterEach(()=>vi.unstubAllEnvs());
describe("connexion SMS",()=>{
  it("désactivée par défaut : aucune requête SMS",async()=>{
    vi.stubEnv("RELAIS_PILOT_PHONE_AUTH","0");
    expect(await requestPhoneOtp("login",null,f())).toMatchObject({error:expect.any(String)});
    expect(send).not.toHaveBeenCalled();
  });
  it("normalise le numéro français et ne relaie pas de code",async()=>{
    expect(await requestPhoneOtp("login",null,f())).toMatchObject({phone:"+33600000001",info:expect.any(String)});
    expect(send).toHaveBeenCalledWith({phoneNumber:"+33600000001"});
  });
  it("un vrai OTP est remis au fournisseur, sans positionner la session dans l'application",async()=>{
    await expect(verifyPhoneOtp("login",null,f("0600000002"))).rejects.toThrow("REDIRECT:/passager");
    expect(verify).toHaveBeenCalledWith(expect.objectContaining({phoneNumber:"+33600000002",code:"123456",updatePhoneNumber:false}));
  });
  it("code erroné : aucune redirection",async()=>{
    verify.mockResolvedValue({error:{code:"INVALID_OTP"}});
    expect(await verifyPhoneOtp("login",null,f("0600000003"))).toMatchObject({error:expect.any(String)});
  });
  it("association : exige une session existante vérifiée",async()=>{
    expect(await requestPhoneOtp("attach",null,f("0600000004"))).toMatchObject({error:expect.any(String)});
    expect(send).not.toHaveBeenCalled();
    user.mockResolvedValue({id:"same-id",emailVerified:true});
    await expect(verifyPhoneOtp("attach",null,f("0600000004"))).rejects.toThrow("REDIRECT:/passager");
    expect(verify).toHaveBeenCalledWith(expect.objectContaining({updatePhoneNumber:true}));
  });
});
