import {afterEach,beforeEach,expect,it,vi} from "vitest";
const user=vi.fn(),book=vi.fn(),preview=vi.fn(),alert=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/alerts",()=>({scheduleAlerts:()=>alert()}));
vi.mock("next/headers",()=>({headers:async()=>new Headers()}));
vi.mock("@/lib/bookings/passenger-series",()=>{
 class SeriesError extends Error{constructor(public reason:string){super(reason);}}
 class SeriesChanged extends SeriesError{constructor(public rides:unknown[]){super("changed");}}
 return {SeriesError,SeriesChanged,bookSeries:(...a:unknown[])=>book(...a),previewSeries:(...a:unknown[])=>preview(...a)};
});
const {bookSeriesAction}=await import("./actions");
const U="11111111-1111-4111-8111-111111111111",S="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",R="RV-2612-000042",rides=[{at:"2027-01-08T08:30",cents:4400}];
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:U,email:"p@example.test",emailVerified:true});book.mockResolvedValue({count:1,confirmed:1});});
afterEach(()=>vi.unstubAllEnvs());
it("renvoie l'identifiant opaque de la série enregistrée, pas des compteurs via URL",async()=>{
 expect(await bookSeriesAction(R,S,rides)).toEqual({href:"/passager/courses?serie="+S});
 expect(book).toHaveBeenCalledWith(U,{reference:R,requestId:S,rides});
 expect(alert).toHaveBeenCalledOnce();
});
it("un échec de planification d'alerte n'annule pas le reçu après la transaction",async()=>{
 alert.mockImplementationOnce(()=>{throw Error("offline");});
 expect(await bookSeriesAction(R,S,rides)).toEqual({href:"/passager/courses?serie="+S});
 expect(book).toHaveBeenCalledOnce();
});
it("sans session ou identifiant non conforme, pas de création",async()=>{
 user.mockResolvedValueOnce(null);expect(await bookSeriesAction(R,S,rides)).toHaveProperty("error");
 expect(await bookSeriesAction(R,"12-12",rides)).toHaveProperty("error");
 expect(book).not.toHaveBeenCalled();expect(alert).not.toHaveBeenCalled();
});
it("si le serveur de réservation échoue, ne présente jamais de reçu",async()=>{
 book.mockRejectedValueOnce(Error("uncertain"));
 const result=await bookSeriesAction(R,S,rides);expect(result.error).toContain("Vérifiez Mes réservations");expect(result.href).toBeUndefined();expect(result).toHaveProperty("uncertain",true);expect(alert).not.toHaveBeenCalled();
});

it("un résultat vide ou incohérent ne crée pas de reçu",async()=>{
 book.mockResolvedValueOnce({count:0,confirmed:0});
 const result=await bookSeriesAction(R,S,rides);expect(result.error).toContain("Vérifiez Mes réservations");expect(result.href).toBeUndefined();expect(result).toHaveProperty("uncertain",true);expect(alert).not.toHaveBeenCalled();
});

it("un identifiant déjà utilisé demande de vérifier le même reçu",async()=>{
 const {SeriesError}=await import("@/lib/bookings/passenger-series");
 book.mockRejectedValueOnce(new SeriesError("reused"));
 const response=await bookSeriesAction(R,S,rides);expect(response).toHaveProperty("uncertain",true);expect(response.href).toBeUndefined();
 expect(alert).not.toHaveBeenCalled();
});
it("une modification de prix connue reste une erreur certaine et révisable",async()=>{
 const {SeriesChanged}=await import("@/lib/bookings/passenger-series");
 const fresh=[{at:rides[0]!.at,cents:4500,status:"free" as const}];
 book.mockRejectedValueOnce(new SeriesChanged(fresh));
 const response=await bookSeriesAction(R,S,rides);expect(response.rides).toEqual(fresh);expect(response).not.toHaveProperty("uncertain",true);
 expect(alert).not.toHaveBeenCalled();
});

it("chevauchement transactionnel : aucun reçu, aucune alerte, recalcul obligatoire",async()=>{
 const {SeriesError}=await import("@/lib/bookings/passenger-series");
 book.mockRejectedValueOnce(new SeriesError("overlap"));
 const result=await bookSeriesAction(R,S,rides);expect(result.error).toContain("trop proche");expect(result).toHaveProperty("recalc",true);expect(result.href).toBeUndefined();expect(result).not.toHaveProperty("uncertain",true);expect(alert).not.toHaveBeenCalled();
});
