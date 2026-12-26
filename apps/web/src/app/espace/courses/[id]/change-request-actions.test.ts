import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const read=vi.fn(),driver=vi.fn();
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
vi.mock("next/cache",()=>({revalidatePath:()=>{}}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>driver()}));
vi.mock("@/lib/passenger-change-requests",()=>({readDriverChange:(...a:unknown[])=>read(...a)}));
const {markChangeReadAction}=await import("./change-request-actions");
const booking="11111111-1111-4111-8111-111111111111",request="22222222-2222-4222-8222-222222222222";
const form=(req=request)=>{const f=new FormData();f.set("booking",booking);f.set("request",req);return f;};
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");driver.mockResolvedValue("driver");read.mockResolvedValue("read");});
afterEach(()=>vi.unstubAllEnvs());
describe("lecture de la demande",()=>{
 it("enregistre une lecture sans accepter ni changer la réservation",async()=>{expect(await markChangeReadAction(null,form())).toEqual({info:"Lecture enregistrée. Aucun changement de réservation."});expect(read).toHaveBeenCalledWith("driver",booking,request);});
 it("rejette un identifiant incorrect ou une demande inaccessible",async()=>{expect(await markChangeReadAction(null,form("bad"))).toHaveProperty("error");expect(read).not.toHaveBeenCalled();read.mockResolvedValue("unavailable");expect(await markChangeReadAction(null,form())).toHaveProperty("error");});
});
