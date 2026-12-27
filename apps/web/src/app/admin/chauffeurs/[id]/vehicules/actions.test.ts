import {beforeEach,afterEach,it,expect,vi} from "vitest";
const guard=vi.fn(),review=vi.fn(),revalidate=vi.fn();vi.mock("@/lib/admin-guard",()=>({adminIdOrNotFound:()=>guard()}));vi.mock("@/lib/drivers/vehicle-review",()=>({reviewVehicleDocument:(...a:unknown[])=>review(...a)}));vi.mock("next/cache",()=>({revalidatePath:(p:string)=>revalidate(p)}));vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
import {reviewVehicleDocAction} from "./actions";
const D="11111111-1111-4111-8111-111111111111",V="22222222-2222-4222-8222-222222222222",P="33333333-3333-4333-8333-333333333333";
const form=()=>{const f=new FormData();for(const [k,v] of Object.entries({doc:P,vehicle:V,make:"Tesla",model:"Y",plate:"AB-123-CD",decision:"approve",confirm:"yes",note:"",admin:"evil"}))f.set(k,v);return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");guard.mockResolvedValue("admin");review.mockResolvedValue("approved");});afterEach(()=>vi.unstubAllEnvs());
it("admin session vérifiée, paramètres enregistrés et revalidation",async()=>{const r=await reviewVehicleDocAction(D,null,form());expect(review.mock.calls[0][0]).toBe("admin");expect(review.mock.calls[0][1]).toBe(D);expect(r?.info).toContain("validée");expect(revalidate).toHaveBeenCalledWith(`/admin/chauffeurs/${D}/vehicules`);});
it("hors pilote avant garde",async()=>{vi.stubEnv("RELAIS_PILOT","0");await expect(reviewVehicleDocAction(D,null,form())).rejects.toThrow("NOT_FOUND");expect(guard).not.toHaveBeenCalled();});
it("échec concurrent sans faux succès",async()=>{review.mockResolvedValueOnce("stale");expect((await reviewVehicleDocAction(D,null,form()))?.error).toContain("Actualise");expect(revalidate).not.toHaveBeenCalled();});
