import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {readFleetVehicles,changeFleetVehicle} from "./fleet-vehicles";
const A="11111111-1111-4111-8111-111111111111",F="22222222-2222-4222-8222-222222222222",B="33333333-3333-4333-8333-333333333333";
beforeEach(()=>db.reset());
it("projection distincte entre véhicule privé et partagé",async()=>{db.replies.push([[{state:{id:F,name:"Flotte",can_share:true,consent_context:F,own:[{id:B,make:"Tesla",model:"Y",category:"electrique",seats:4,luggage:2,plate:"AB-123-CD",share_id:null,share_version:null}],shared:[{id:B,owner:"Autre société",make:"Mercedes",model:"V",category:"van",seats:6,luggage:null,plate:"SECRET",active:true,vehicle_id:"SECRET",notes:"SECRET"}]}}]]);const r=await readFleetVehicles(A,F);expect(r?.own[0]?.plate).toBe("AB-123-CD");expect(r?.shared[0]?.luggage).toBeNull();expect(JSON.stringify(r?.shared)).not.toContain("SECRET");expect(r?.shared[0]).not.toHaveProperty("active");expect(db.calls[0]?.userId).toBe(A);});
it("un tiers ne reçoit aucune projection",async()=>{db.replies.push([[{state:null}]]);expect(await readFleetVehicles(A,F)).toBeNull();});
it("UUID invalide bloqué avant SQL",async()=>{await expect(readFleetVehicles(A,"bad")).rejects.toThrow();expect(db.calls).toHaveLength(0);});
it("partage uniquement équipe et véhicule",async()=>{db.replies.push([[{result:"shared"}]]);expect(await changeFleetVehicle(A,F,B,"share",{context:F,version:null})).toBe("shared");expect(db.calls[0]?.queries[0]?.values).toEqual([F,B,F,null]);expect(db.calls[0]?.queries[0]?.text).toContain("app.share_fleet_vehicle");});
it("retrait vise le consentement exact, pas une nouvelle version",async()=>{db.replies.push([[{result:"revoked"}]]);expect(await changeFleetVehicle(A,F,B,"revoke")).toBe("revoked");expect(db.calls[0]?.queries[0]?.text).toContain("app.revoke_fleet_vehicle");});
it("action inconnue et résultat inattendu refusés",async()=>{await expect(changeFleetVehicle(A,F,B,"activate")).rejects.toThrow();expect(db.calls).toHaveLength(0);db.replies.push([[{result:"activated"}]]);await expect(changeFleetVehicle(A,F,B,"share",{context:F,version:null})).rejects.toThrow();});

it("un contexte ancien ou une révision ancienne reste un conflit",async()=>{db.replies.push([[{result:"stale"}]]);expect(await changeFleetVehicle(A,F,B,"share",{context:F,version:B})).toBe("stale");expect(db.calls[0]?.queries[0]?.values).toEqual([F,B,F,B]);});
