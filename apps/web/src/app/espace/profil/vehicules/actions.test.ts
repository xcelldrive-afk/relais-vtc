import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
const guard=vi.fn(),add=vi.fn(),save=vi.fn(),revalidate=vi.fn();
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));vi.mock("next/cache",()=>({revalidatePath:(p:string)=>revalidate(p)}));vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("@/lib/drivers/vehicle-inventory",()=>({addVehicle:(...a:unknown[])=>add(...a),saveVehicleDates:(...a:unknown[])=>save(...a)}));
import {addVehicleAction,saveDatesAction} from "./actions";
const form=(data:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries(data))f.set(k,v);return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");guard.mockResolvedValue("owner");add.mockResolvedValue("created");save.mockResolvedValue("saved");});afterEach(()=>vi.unstubAllEnvs());
describe("actions véhicule pilote",()=>{
 it("refuse hors pilote avant toute lecture",async()=>{vi.stubEnv("RELAIS_PILOT","0");await expect(addVehicleAction(null,form({}))).rejects.toThrow("NOT_FOUND");expect(guard).not.toHaveBeenCalled();expect(add).not.toHaveBeenCalled();});
 it("l'identité ne vient jamais du formulaire",async()=>{const r=await addVehicleAction(null,form({make:"Tesla",model:"Y",plate:"AB-123-CD",category:"electrique",seats:"4",luggage:"3",driverId:"evil",isActive:"true"}));expect(add).toHaveBeenCalledWith("owner",{make:"Tesla",model:"Y",plate:"AB-123-CD",category:"electrique",seats:"4",luggage:"3"});expect(r?.info).toContain("non actif");expect(revalidate).toHaveBeenCalledWith("/espace/profil/vehicules");});
 it("un doublon ne déclenche pas de faux succès",async()=>{add.mockResolvedValueOnce("duplicate");expect((await addVehicleAction(null,form({})))?.error).toContain("immatriculation");});
 it("protège contre l'effacement involontaire par formulaire incomplet",async()=>{expect((await saveDatesAction(null,form({vehicle:"v",revision:"0",maintenance:""})))?.error).toBeTruthy();expect(save).not.toHaveBeenCalled();});
 it("signale version obsolète",async()=>{save.mockResolvedValueOnce("stale");expect((await saveDatesAction(null,form({vehicle:"v",revision:"0",insurance:"",inspection:"",maintenance:""})))?.error).toContain("actualise");expect(revalidate).not.toHaveBeenCalled();});
});
