import {beforeEach,afterEach,it,expect,vi} from "vitest";
const auth={signIn:{magicLink:vi.fn(),emailOtp:vi.fn()},emailOtp:{sendVerificationOtp:vi.fn()}};
vi.mock("@/lib/neon-auth",()=>({getAuth:()=>auth}));
vi.mock("next/headers",()=>({headers:async()=>new Headers({"x-forwarded-for":"192.0.2.1","host":"relais-pilot.vercel.app"})}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url)}}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({sqlOwner:()=>async()=>[{ok:false}]}));
vi.mock("@/lib/site-origin",()=>({siteOrigin:async()=>"https://relais-pilot.vercel.app"}));
const form=(data:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","1");auth.signIn.magicLink.mockResolvedValue({data:{status:true},error:null});auth.signIn.emailOtp.mockResolvedValue({data:{},error:null});auth.emailOtp.sendVerificationOtp.mockResolvedValue({data:{},error:null});});
afterEach(()=>vi.unstubAllEnvs());
it("les actions de connexion sans mot de passe sont disponibles",async()=>{
 const mod=await import("./actions").catch(()=>null);
 expect(typeof mod?.requestEmailLogin).toBe("function");
});
it("demande un lien sans utiliser la redirection arbitraire du formulaire",async()=>{
 const {requestEmailLogin}=await import("./actions");
 const state=await requestEmailLogin(null,form({email:" Pilot@example.test ",method:"link",espace:"passager",callbackURL:"https://evil.test"}));
 expect(state).toMatchObject({info:expect.any(String)});
 expect(auth.signIn.magicLink).toHaveBeenCalledWith({email:"pilot@example.test",callbackURL:"https://relais-pilot.vercel.app/passager",newUserCallbackURL:"https://relais-pilot.vercel.app/passager",errorCallbackURL:"https://relais-pilot.vercel.app/connexion/email?espace=passager&erreur=lien"});
});
it("le lien est bloqué si la configuration n’est pas activée",async()=>{
 vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","0");
 const {requestEmailLogin}=await import("./actions");
 expect(await requestEmailLogin(null,form({email:"blocked@example.test",method:"link"}))).toMatchObject({error:expect.any(String)});expect(auth.signIn.magicLink).not.toHaveBeenCalled();
});
it("le code de connexion utilise le type sign-in et le compte vérifié",async()=>{
 const {requestEmailLogin,verifyEmailLogin}=await import("./actions");
 expect(await requestEmailLogin(null,form({email:"otp@example.test",method:"code"}))).toMatchObject({email:"otp@example.test",info:expect.any(String)});
 expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({email:"otp@example.test",type:"sign-in"});
 await expect(verifyEmailLogin(null,form({email:"otp@example.test",code:"123456",espace:"passager"}))).rejects.toThrow("REDIRECT:/passager");
 expect(auth.signIn.emailOtp).toHaveBeenCalledWith({email:"otp@example.test",otp:"123456"});
});
it("refuse les codes mal formés, les e-mails invalides et le hors pilote",async()=>{
 const {requestEmailLogin,verifyEmailLogin}=await import("./actions");
 expect(await requestEmailLogin(null,form({email:"bad",method:"code"}))).toMatchObject({error:expect.any(String)});
 expect(await verifyEmailLogin(null,form({email:"otp@example.test",code:"12345"}))).toMatchObject({error:expect.any(String)});
 vi.stubEnv("RELAIS_PILOT","0");expect(await requestEmailLogin(null,form({email:"outside@example.test",method:"link"}))).toMatchObject({error:expect.any(String)});
 expect(auth.signIn.magicLink).not.toHaveBeenCalled();expect(auth.signIn.emailOtp).not.toHaveBeenCalled();
});
it("essai privé : aucun code envoyé ni vérifié sans invitation",async()=>{
 vi.stubEnv("RELAIS_PILOT","");vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RELAIS_APP_COMPLETE","1");vi.stubEnv("RELAIS_INVITES","invite@example.test");
 const {requestEmailLogin,verifyEmailLogin}=await import("./actions");
 expect(await requestEmailLogin(null,form({email:"inconnu@example.test",method:"code"}))).toMatchObject({error:expect.stringContaining("sur invitation")});
 expect(await verifyEmailLogin(null,form({email:"inconnu@example.test",code:"123456"}))).toMatchObject({error:expect.stringContaining("sur invitation")});
 expect(auth.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();expect(auth.signIn.emailOtp).not.toHaveBeenCalled();
 expect(await requestEmailLogin(null,form({email:"Invite@example.test",method:"code"}))).toMatchObject({email:"invite@example.test"});
});
