import {beforeEach,afterEach,it,expect,vi} from "vitest";
const session=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>session()}));
const auth={signIn:{magicLink:vi.fn(),emailOtp:vi.fn()},emailOtp:{sendVerificationOtp:vi.fn()}};
vi.mock("@/lib/neon-auth",()=>({getAuth:()=>auth}));
vi.mock("next/headers",()=>({headers:async()=>new Headers({"x-forwarded-for":"192.0.2.1","host":"relais-pilot.vercel.app"})}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url)}}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({sqlOwner:()=>async()=>[{ok:false}]}));
vi.mock("@/lib/site-origin",()=>({siteOrigin:async()=>"https://relais-pilot.vercel.app"}));
const form=(data:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);return f;};
beforeEach(()=>{vi.clearAllMocks();session.mockReset();session.mockResolvedValue({id:"11111111-1111-1111-1111-111111111111",email:"otp@example.test",emailVerified:true});vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","1");auth.signIn.magicLink.mockResolvedValue({data:{status:true},error:null});auth.signIn.emailOtp.mockResolvedValue({data:{},error:null});auth.emailOtp.sendVerificationOtp.mockResolvedValue({data:{},error:null});});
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

it.each([null,{email:"wrong@example.test",emailVerified:true},{email:"missing@example.test",emailVerified:false}])("ne redirige pas si le code est accepté mais le compte vérifié ne correspond pas",async u=>{
 session.mockResolvedValueOnce(u);
 const {verifyEmailLogin}=await import("./actions");
 const state=await verifyEmailLogin(null,form({email:"missing@example.test",code:"123456",espace:"passager"}));
 expect(state).toMatchObject({confirmationPending:true,info:expect.stringContaining("session")});
 expect(state?.error).toBeUndefined();
 expect(session).toHaveBeenCalledTimes(1);
});
it("une panne de lecture de session ne confirme pas la connexion",async()=>{
 session.mockRejectedValueOnce(new Error("provider unavailable"));
 const {verifyEmailLogin}=await import("./actions");
 expect(await verifyEmailLogin(null,form({email:"session-error@example.test",code:"123456"}))).toMatchObject({confirmationPending:true,info:expect.stringContaining("session")});
});


it("conserve le formulaire du même code si le renvoi échoue chez le fournisseur",async()=>{
 const {requestEmailLogin}=await import("./actions");
 const previous=await requestEmailLogin(null,form({email:"retry@example.test",method:"code"}));
 expect(previous).toMatchObject({email:"retry@example.test",method:"code",info:expect.any(String)});
 auth.emailOtp.sendVerificationOtp.mockResolvedValueOnce({data:null,error:{code:"SERVICE_UNAVAILABLE"}});
 const state=await requestEmailLogin(previous,form({email:" Retry@example.test ",method:"code"}));
 expect(state).toMatchObject({email:"retry@example.test",method:"code",error:expect.any(String)});
 expect(state?.info).toBeUndefined();
 expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(2);
});
it("conserve le code précédent lorsque la limite de renvois est atteinte",async()=>{
 const {requestEmailLogin}=await import("./actions");
 const data=form({email:"retry-limit@example.test",method:"code"});
 let previous=await requestEmailLogin(null,data);
 previous=await requestEmailLogin(previous,data);
 previous=await requestEmailLogin(previous,data);
 expect(previous).toMatchObject({email:"retry-limit@example.test",method:"code",info:expect.any(String)});
 const state=await requestEmailLogin(previous,data);
 expect(state).toMatchObject({email:"retry-limit@example.test",method:"code",error:expect.stringContaining("Trop")});
 expect(state?.info).toBeUndefined();
 expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(3);
});
it("ne conserve pas une demande pour une autre adresse ni pour un lien magique",async()=>{
 const {requestEmailLogin}=await import("./actions");
 const previous={email:"old@example.test",method:"code" as const,info:"Code demandé"};
 auth.emailOtp.sendVerificationOtp.mockResolvedValueOnce({data:null,error:{code:"SERVICE_UNAVAILABLE"}});
 const different=await requestEmailLogin(previous,form({email:"new@example.test",method:"code"}));
 expect(different).toEqual({error:expect.any(String)});
 vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","0");
 const link=await requestEmailLogin(previous,form({email:"old@example.test",method:"link"}));
 expect(link).toEqual({error:expect.any(String)});
});
it("n’affiche pas le formulaire après un premier envoi refusé",async()=>{
 const {requestEmailLogin}=await import("./actions");
 auth.emailOtp.sendVerificationOtp.mockResolvedValueOnce({data:null,error:{code:"SERVICE_UNAVAILABLE"}});
 expect(await requestEmailLogin(null,form({email:"first-fail@example.test",method:"code"}))).toEqual({error:expect.any(String)});
});

type ConfirmAction=(previous:null,form:FormData)=>Promise<unknown>;
async function confirmationAction():Promise<ConfirmAction>{
 const mod=await import("./actions");const action=(mod as unknown as {confirmEmailSession?:ConfirmAction}).confirmEmailSession;
 expect(typeof action).toBe("function");return action!;
}
it("récupère la session sur une nouvelle requête sans renvoyer ni rejouer le code",async()=>{
 const {verifyEmailLogin}=await import("./actions");
 session.mockResolvedValueOnce(null).mockResolvedValueOnce({id:"11111111-1111-1111-1111-111111111111",email:" OTP@example.test ",emailVerified:true});
 const state=await verifyEmailLogin(null,form({email:"otp@example.test",code:"123456",espace:"passager"}));
 expect(state).toMatchObject({confirmationPending:true,info:expect.stringContaining("session")});
 const confirm=await confirmationAction();
 await expect(confirm(null,form({email:"otp@example.test",espace:"passager"}))).rejects.toThrow("REDIRECT:/passager");
 expect(auth.signIn.emailOtp).toHaveBeenCalledTimes(1);
 expect(auth.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();
});
it.each([null,{email:"wrong@example.test",emailVerified:true},{email:"otp@example.test",emailVerified:false}])("la nouvelle requête ne confirme jamais un compte absent, différent ou non vérifié",async u=>{
 const confirm=await confirmationAction();session.mockResolvedValueOnce(u);
 expect(await confirm(null,form({email:"otp@example.test",espace:"admin"}))).toMatchObject({error:expect.any(String)});
 expect(auth.signIn.emailOtp).not.toHaveBeenCalled();
});
it("une erreur de lecture de session ne confirme aucun accès",async()=>{
 const confirm=await confirmationAction();session.mockRejectedValueOnce(new Error("provider unavailable"));
 expect(await confirm(null,form({email:"otp@example.test"}))).toMatchObject({error:expect.any(String)});
});
it("la confirmation garde l'invitation et limite la redirection à un espace connu",async()=>{
 const confirm=await confirmationAction();
 await expect(confirm(null,form({email:"otp@example.test",espace:"https://evil.test"}))).rejects.toThrow("REDIRECT:/espace");
 vi.stubEnv("RELAIS_PILOT","");vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RELAIS_APP_COMPLETE","1");vi.stubEnv("RELAIS_INVITES","invite@example.test");
 expect(await confirm(null,form({email:"otp@example.test",espace:"admin"}))).toMatchObject({error:expect.stringContaining("sur invitation")});
 expect(auth.signIn.emailOtp).not.toHaveBeenCalled();
});
it("aucun mécanisme de reprise sans un e-mail valide ou hors application complète",async()=>{
 const confirm=await confirmationAction();
 expect(await confirm(null,form({email:"bad"}))).toMatchObject({error:expect.any(String)});
 vi.stubEnv("RELAIS_PILOT","0");
 expect(await confirm(null,form({email:"otp@example.test"}))).toMatchObject({error:expect.any(String)});
 expect(session).not.toHaveBeenCalled();
});
