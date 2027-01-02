import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const user=vi.fn(),submit=vi.fn(),revalidate=vi.fn(),alerts=vi.fn();
vi.mock("@/lib/alerts",()=>({scheduleAlerts:()=>alerts()}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/cache",()=>({revalidatePath:(...a:unknown[])=>revalidate(...a)}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/passenger-change-requests",()=>({submitPassengerChange:(...a:unknown[])=>submit(...a)}));
const {requestChangeAction}=await import("./actions");
const ref="RV-2710-100001",request="11111111-1111-4111-8111-111111111111";
function form(fields:Record<string,string>={}){
 const f=new FormData();for(const [k,v] of Object.entries({reference:ref,request,kind:"modify",note:"Nouvelle heure à discuter",ack:"on",...fields}))f.set(k,v);
 return f;
}
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});submit.mockResolvedValue("saved");});
afterEach(()=>vi.unstubAllEnvs());
describe("demande de changement passager",()=>{
 it("exige un compte vérifié",async()=>{user.mockResolvedValue({id:"passenger",emailVerified:false});expect(await requestChangeAction(null,form())).toHaveProperty("error");expect(submit).not.toHaveBeenCalled();});
 it("rejette absence d'accord et contenu invalide",async()=>{
  const invalid:Record<string,string>[]=[{ack:""},{reference:"bad"},{request:"bad"},{kind:"pay"},{note:" "},{note:"a".repeat(501)}];
  for(const fields of invalid)expect(await requestChangeAction(null,form(fields))).toHaveProperty("error");
  expect(submit).not.toHaveBeenCalled();
 });
 it("enregistre une demande et n'annonce pas d'annulation effective",async()=>{
  const result=await requestChangeAction(null,form({kind:"cancel"}));
  expect(submit).toHaveBeenCalledWith("passenger",{reference:ref,request,kind:"cancel",note:"Nouvelle heure à discuter"});
  expect(result?.info).toContain("dossier reste inchangé");expect(revalidate).toHaveBeenCalled();
 });
 it("n'annonce aucun succès si demande en attente ou échec de la base",async()=>{
  submit.mockResolvedValue("pending");expect(await requestChangeAction(null,form())).toHaveProperty("error");
  submit.mockRejectedValue(new Error("network"));expect(await requestChangeAction(null,form())).toHaveProperty("error");
 });
 it("verrouille une demande incertaine sans renvoyer automatiquement une écriture",async()=>{
  submit.mockRejectedValueOnce(new Error("network"));
  const state=await requestChangeAction(null,form({kind:"cancel"}));
  expect(state).toMatchObject({reviewRequired:true,error:expect.stringContaining("Vérifiez")});
  expect(alerts).not.toHaveBeenCalled();
  expect(await requestChangeAction(state,form({kind:"modify"}))).toEqual(state);
  expect(submit).toHaveBeenCalledTimes(1);
 });
 it("conserve un reçu confirmé même si l'actualisation échoue ensuite",async()=>{
  revalidate.mockImplementation(()=>{throw Error("cache");});
  const state=await requestChangeAction(null,form({kind:"cancel"}));
  expect(state).toMatchObject({reviewRequired:true,info:expect.stringContaining("Demande enregistrée")});
  expect(alerts).toHaveBeenCalledOnce();
 });
 it("ne transforme pas un enregistrement confirmé en erreur si l'alerte ne peut pas être planifiée",async()=>{
  alerts.mockImplementation(()=>{throw Error("alert");});
  const state=await requestChangeAction(null,form());
  expect(state).toMatchObject({reviewRequired:true,info:expect.stringContaining("Demande enregistrée")});
 });
 it("impose une relecture du dossier si une demande existe déjà",async()=>{
  submit.mockResolvedValue("pending");
  expect(await requestChangeAction(null,form())).toMatchObject({reviewRequired:true,error:expect.stringContaining("lecture")});
  expect(alerts).not.toHaveBeenCalled();
 });
});
