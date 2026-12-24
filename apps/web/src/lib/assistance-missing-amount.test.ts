import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {listMissions} from "./assistance";
const A="11111111-1111-4111-8111-111111111111";
beforeEach(()=>db.reset());
it.each([[null,null],["8000",8000],["",null],["non renseigné",null],["0",null]] as const)("ne fabrique pas un montant dans la liste historique : %s",async (amount,expected)=>{
 db.replies.push([[{booking_id:A,reference:"RV-2612-000042",company_name:"Assisteur fictif",file_number:"TEST",pickup_at:"2026-12-24T12:00:00Z",pickup_address:"Départ fictif",dropoff_address:"Arrivée fictive",status:"completed",total_cents:amount,driver_company:null,completed_at:"2026-12-24T13:00:00Z",due_on:"2027-01-24",paid_on:null}]]);
 expect((await listMissions(A))[0]?.totalCents).toBe(expected);
});
