import {beforeEach,describe,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>({guard:vi.fn(),db:vi.fn(),revalidate:vi.fn()}));
vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:mocks.guard}));
vi.mock("@/lib/db",()=>({withUser:mocks.db}));
vi.mock("next/cache",()=>({revalidatePath:mocks.revalidate}));
vi.mock("next/navigation",()=>({redirect:(url:string)=>{throw Error("REDIRECT:"+url);}}));
import {addNetworkContact,archiveNetworkContact} from "./actions";
const id="13000000-0000-4000-8000-000000000001";
const form=(data:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);return f;};
const base={kind:"driver",name:"Chauffeur fictif",city:"Nantes"};
beforeEach(()=>{vi.resetAllMocks();mocks.guard.mockResolvedValue(id);mocks.db.mockImplementation(async (_u,build)=>build((strings:TemplateStringsArray,...values:unknown[])=>({strings:[...strings],values})));});
describe("répertoire administratif",()=>{
 it("ne touche pas la base sans administrateur",async()=>{mocks.guard.mockRejectedValueOnce(Error("NOT_FOUND"));await expect(addNetworkContact(null,form(base))).rejects.toThrow("NOT_FOUND");expect(mocks.db).not.toHaveBeenCalled();});
 it.each(["admin","constructor","__proto__",""])("refuse le type %s",async(kind)=>{expect((await addNetworkContact(null,form({...base,kind})))?.error).toBeTruthy();expect(mocks.db).not.toHaveBeenCalled();});
 it("refuse les coordonnées invalides",async()=>{expect((await addNetworkContact(null,form({...base,email:"invalide"})))?.error).toBeTruthy();expect((await addNetworkContact(null,form({...base,phone:"123"})))?.error).toBeTruthy();expect(mocks.db).not.toHaveBeenCalled();});
 it.each(["driver","operator","referrer","assistance","business","other"])("crée uniquement une fiche de type %s et redirige",async(kind)=>{let queries:unknown[]=[];mocks.db.mockImplementationOnce(async (_u,build)=>{queries=build((strings:TemplateStringsArray,...values:unknown[])=>({text:strings.join("?"),values}));return [];});await expect(addNetworkContact(null,form({...base,kind,email:"TEST@EXAMPLE.INVALID",name:"  Société    fictive  "}))).rejects.toThrow("REDIRECT:/admin/reseau?kind="+kind);expect(queries).toEqual([{text:"SELECT app.admin_add_network_contact(?,?,?,?,?,?,?)",values:[kind,"Société fictive",null,"test@example.invalid",null,"Nantes",null]}]);expect(mocks.revalidate).toHaveBeenCalledWith("/admin/reseau");});
 it("retourne un message de doublon sans confirmer l’ajout",async()=>{mocks.db.mockRejectedValueOnce({code:"23505"});expect((await addNetworkContact(null,form(base)))?.error).toMatch(/existe déjà/);expect(mocks.revalidate).not.toHaveBeenCalled();});
 it("archive ou restaure une fiche, sans compte ni autre commande",async()=>{let queries:unknown[]=[];mocks.db.mockImplementationOnce(async (_u,build)=>{queries=build((strings:TemplateStringsArray,...values:unknown[])=>({text:strings.join("?"),values}));return [];});expect(await archiveNetworkContact(id,true,null)).toEqual({info:"Fiche archivée."});expect(queries).toEqual([{text:"SELECT app.admin_archive_network_contact(?::uuid,?)",values:[id,true]}]);expect(await archiveNetworkContact("invalid",true,null)).toEqual({error:"Fiche invalide."});expect(mocks.db).toHaveBeenCalledTimes(1);});
});
