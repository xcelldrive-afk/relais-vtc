import {afterEach,it,expect,vi} from "vitest";
import {authFormErrorCode} from "./auth-form-request";
afterEach(()=>vi.restoreAllMocks());
it("journalise la catégorie de panne connue, jamais les données du fournisseur",async()=>{
 const warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
 const code=await (authFormErrorCode as unknown as (f:()=>Promise<{error?:unknown}>,flow:string)=>Promise<string|null>)(async()=>({error:{code:"INVALID_ORIGIN",message:"Secret42 user@example.test"}}),"signin");
 expect(code).toBe("INVALID_ORIGIN");
 expect(warn).toHaveBeenCalledWith("[auth-form]",{flow:"signin",code:"INVALID_ORIGIN",stage:"response"});
 expect(JSON.stringify(warn.mock.calls)).not.toContain("Secret42");
});
it("un code arbitraire ou une exception ne sort jamais dans les journaux",async()=>{
 const warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
 await authFormErrorCode(async()=>({error:{code:"Secret42-user@example.test",message:"OTP123456"}}),"signup");
 await authFormErrorCode(async()=>{throw new Error("mot de passe secret");},"signin");
 expect(warn.mock.calls).toEqual([
  ["[auth-form]",{flow:"signup",code:"UNKNOWN_AUTH_ERROR",stage:"response"}],
  ["[auth-form]",{flow:"signin",code:"AUTH_UNAVAILABLE",stage:"exception"}]
 ]);
});
