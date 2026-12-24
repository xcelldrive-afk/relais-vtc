import {afterEach,beforeEach,expect,it,vi} from "vitest";
const auth=vi.fn(),link=vi.fn(),driver=vi.fn();
vi.mock("server-only",()=>({}));
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>auth()}));
vi.mock("@/lib/client-links",()=>({passengerClientLink:(id:string)=>link(id)}));
vi.mock("@/lib/public-booking",()=>({getPublicDriver:(slug:string)=>driver(slug)}));
vi.mock("@/lib/directory",()=>({getDirectory:async()=>[]}));
const {selectBookingDriver}=await import("./actions");
const {readBookingAccount}=await import("@/lib/booking-portal-server");
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");
 auth.mockResolvedValue({id:"passenger",name:"Camille Test",email:"verified@example.test",emailVerified:true,verifiedPhone:"+33612345678"});
 link.mockResolvedValue({slug:"referent"});
 driver.mockResolvedValue({slug:"referent",company:"Chauffeur test",vehicleLabel:"Berline",seats:4,options:{}});
});
afterEach(()=>vi.unstubAllEnvs());
it("le portail initial ne reçoit aucune coordonnée, mais la sélection exacte du référent les préremplit",async()=>{
 expect(await readBookingAccount()).toEqual({kind:"linked",slug:"referent"});
 expect(await selectBookingDriver("referent",2)).toEqual({selection:{slug:"referent",company:"Chauffeur test",vehicle:"Berline",seats:4,options:{},accountBooking:true,contact:{clientName:"Camille Test",email:"verified@example.test",phone:"+33612345678"}}});
 expect(link).toHaveBeenCalledWith("passenger");
});
it("une sélection non autorisée ou une capacité insuffisante ne transmet aucune coordonnée",async()=>{
 expect(await selectBookingDriver("autre",2)).toHaveProperty("error");
 expect(driver).not.toHaveBeenCalled();
 expect(await selectBookingDriver("referent",5)).toHaveProperty("error");
});
it("un compte non rattaché ou un invité ne reçoit pas de préremplissage",async()=>{
 link.mockResolvedValue(null);
 const guest={selection:{slug:"referent",company:"Chauffeur test",vehicle:"Berline",seats:4,options:{},accountBooking:false}};
 expect(await selectBookingDriver("referent",2)).toEqual(guest);
 auth.mockResolvedValue(null);
 expect(await selectBookingDriver("referent",2)).toEqual(guest);
});
it("une session non vérifiée ou indisponible ne peut pas obtenir les coordonnées",async()=>{
 auth.mockResolvedValue({id:"passenger",name:"Camille Test",email:"unverified@example.test",emailVerified:false});
 expect(await selectBookingDriver("referent",2)).toHaveProperty("error");
 auth.mockRejectedValue(new Error("session indisponible"));
 expect(await selectBookingDriver("referent",2)).toHaveProperty("error");
 expect(driver).not.toHaveBeenCalled();
});

it("le compte autonome vérifié reçoit ses coordonnées et un historique privé seulement dans la Preview de release",async()=>{
 vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("VERCEL_GIT_COMMIT_REF","release/pilote-chauffeurs-v1");vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING","1");link.mockResolvedValue(null);
 expect(await readBookingAccount()).toEqual({kind:"account"});
 expect(await selectBookingDriver("referent",2)).toEqual({selection:{slug:"referent",company:"Chauffeur test",vehicle:"Berline",seats:4,options:{},accountBooking:false,historyBooking:true,contact:{clientName:"Camille Test",email:"verified@example.test",phone:"+33612345678"}}});
 vi.stubEnv("VERCEL_ENV","production");expect(await readBookingAccount()).toEqual({kind:"unlinked"});
});
