import {beforeEach,afterEach,it,expect,vi} from "vitest";
const guard=vi.fn(),add=vi.fn(),enabled=vi.fn(),revalidate=vi.fn();vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));vi.mock("@/lib/drivers/vehicle-documents",()=>({addVehicleDocument:(...a:unknown[])=>add(...a),vehicleDocumentStorageEnabled:()=>enabled()}));vi.mock("next/cache",()=>({revalidatePath:(p:string)=>revalidate(p)}));vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
import {uploadVehicleDocAction} from "./actions";
const V="22222222-2222-4222-8222-222222222222";
const form=()=>{const f=new FormData();f.set("file",new Blob(["%PDF-1.7"],{type:"application/pdf"}));f.set("expiresOn","");f.set("driverId","evil");return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");enabled.mockReturnValue(true);guard.mockResolvedValue("owner");add.mockResolvedValue("submitted");});afterEach(()=>vi.unstubAllEnvs());
it("désactivation avant upload ; pas de stockage",async()=>{enabled.mockReturnValueOnce(false);expect((await uploadVehicleDocAction(V,"carte_grise",null,form()))?.error).toBeTruthy();expect(add).not.toHaveBeenCalled();});
it("charge sous l'identité authentifiée et ne promet pas une validation",async()=>{const r=await uploadVehicleDocAction(V,"carte_grise",null,form());expect(add.mock.calls[0]?.[0]).toBe("owner");expect(add.mock.calls[0]?.[1]).toBe(V);expect(r?.info).toContain("à vérifier");expect(revalidate).toHaveBeenCalledWith(`/espace/profil/vehicules/${V}/pieces`);});
it("pas de faux succès si service indisponible",async()=>{add.mockRejectedValueOnce(Error("offline"));expect((await uploadVehicleDocAction(V,"carte_grise",null,form()))?.error).toContain("Réessaie");expect(revalidate).not.toHaveBeenCalled();});
