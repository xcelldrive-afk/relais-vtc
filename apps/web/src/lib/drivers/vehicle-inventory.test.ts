import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {parseVehicle,parseVehicleDates,dueState,listVehicles,addVehicle,saveVehicleDates} from "./vehicle-inventory";
const A="11111111-1111-4111-8111-111111111111",V="22222222-2222-4222-8222-222222222222";
const input={make:" Tesla ",model:"Model Y",plate:"ab 123 cd",category:"electrique",seats:"4",luggage:""};
beforeEach(()=>db.reset());
describe("inventaire véhicules",()=>{
 it("normalise sans activer ni accepter un propriétaire fourni",()=>expect(parseVehicle({...input,driverId:"fake",isActive:true})).toEqual({make:"Tesla",model:"Model Y",plate:"AB-123-CD",category:"electrique",seats:4,luggage:null}));
 it.each([{plate:"!@#$"},{make:""},{model:"x".repeat(61)},{category:"luxury"},{seats:"9"},{luggage:"1.5"},{luggage:"13"}])("refuse les champs invalides %j",patch=>expect(()=>parseVehicle({...input,...patch})).toThrow());
 it.each(["2026-02-29","2026-11-31","2030-1-01","2099-12-32","1999-12-31","2101-01-01"])("date invalide %s",date=>expect(()=>parseVehicleDates({insurance:date,inspection:"",maintenance:""})).toThrow());
 it("dates civiles, inconnues et bissextile",()=>expect(parseVehicleDates({insurance:"2028-02-29",inspection:"",maintenance:"2026-12-23"})).toEqual({insurance:"2028-02-29",inspection:null,maintenance:"2026-12-23"}));
 it.each([[null,"unknown"],["2026-12-22","overdue"],["2026-12-23","soon"],["2027-01-22","soon"],["2027-01-23","later"]] as const)("échéance %s %s",(value,expected)=>expect(dueState(value,"2026-12-23")).toBe(expected));
 it("lecture privée, projection contrôlée",async()=>{db.replies.push([[{id:V,make:"Tesla",model:"Y",plate:"AB-123-CD",category:"electrique",seats:4,luggage_capacity:3,is_active:false,insurance_until:"2027-01-01",inspection_due:null,maintenance_due:null,revision:0,driver_id:"secret",photo_keys:["secret"]}]]);const r=await listVehicles(A);expect(db.calls[0]?.userId).toBe(A);expect(r[0]).toMatchObject({id:V,active:false,insurance:"2027-01-01"});expect(JSON.stringify(r)).not.toContain("secret");});
 it("ajoute via RPC sans indicateur d'activation",async()=>{db.replies.push([[{result:"created"}]]);expect(await addVehicle(A,input)).toBe("created");expect(db.calls[0]?.queries[0]?.values).toEqual(["Tesla","Model Y","AB-123-CD","electrique",4,null]);});
 it("mise à jour avec UUID et version observée",async()=>{db.replies.push([[{result:"saved"}]]);expect(await saveVehicleDates(A,V,"0",{insurance:"2027-01-01",inspection:"",maintenance:""})).toBe("saved");expect(db.calls[0]?.queries[0]?.values).toEqual([V,0,"2027-01-01",null,null]);});
 it("UUID/version invalides : pas de SQL",async()=>{await expect(saveVehicleDates(A,"invalid","0",{insurance:"",inspection:"",maintenance:""})).rejects.toThrow();expect(db.calls).toHaveLength(0);});
});
