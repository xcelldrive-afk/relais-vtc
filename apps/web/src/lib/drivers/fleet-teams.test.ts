import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {readFleets,mutateFleet} from "./fleet-teams";
const A="11111111-1111-4111-8111-111111111111",F="22222222-2222-4222-8222-222222222222",B="33333333-3333-4333-8333-333333333333";
beforeEach(()=>db.reset());
it("projection minimale et privée, pas de finance",async()=>{
 db.replies.push([[{state:{verified:true,reference:null,teams:[{id:F,name:"Flotte A",role:"owner",members:[{id:A,name:"A",role:"owner",me:true,email:"secret"}],invites:[],turnover:1234}],invitations:[]}}]]);
 const r=await readFleets(A);expect(r?.teams[0]?.name).toBe("Flotte A");expect(JSON.stringify(r)).not.toContain("secret");expect(JSON.stringify(r)).not.toContain("turnover");expect(db.calls[0]?.userId).toBe(A);
});
it("refuse un identifiant incorrect avant SQL",async()=>{await expect(mutateFleet(A,{kind:"invite",fleet:F,reference:"bad"})).rejects.toThrow();expect(db.calls).toHaveLength(0)});
it("invitation uniquement par référence",async()=>{db.replies.push([[{result:"invited"}]]);expect(await mutateFleet(A,{kind:"invite",fleet:F,reference:B})).toBe("invited");expect(db.calls[0]?.queries[0]?.values).toEqual([F,B]);});
it("aucun rôle imposé au membre",async()=>{db.replies.push([[{result:"accepted"}]]);expect(await mutateFleet(A,{kind:"accept",invite:B})).toBe("accepted");expect(db.calls[0]?.queries[0]?.values).toEqual([B]);});
it("rejette un résultat inattendu",async()=>{db.replies.push([[{result:"admin"}]]);await expect(mutateFleet(A,{kind:"create",name:"Team"})).rejects.toThrow();});
it("délégation nominative limitée aux fonctions de l'équipe",async()=>{db.replies.push([[{result:"proposed"}]]);expect(await mutateFleet(A,{kind:"proposeManager",fleet:F,member:B})).toBe("proposed");expect(db.calls[0]?.queries[0]?.values).toEqual([F,B]);});
it("acceptation distincte d'une appartenance",async()=>{db.replies.push([[{result:"delegated"}]]);expect(await mutateFleet(B,{kind:"acceptManager",grant:F})).toBe("delegated");expect(db.calls[0]?.queries[0]?.text).toContain("app.accept_fleet_management");});
it("projection gestionnaire sans données privées",async()=>{db.replies.push([[{state:{verified:true,reference:null,teams:[{id:F,name:"Flotte",role:"manager",members:[{id:B,name:"B",role:"manager",me:true}],invites:[],management:[{id:F,member:B,name:"B",me:true,status:"active",expires:"2027-01-01T10:00:00Z",salary:"secret"}]}],invitations:[]}}]]);const r=await readFleets(B);expect(r?.teams[0]?.role).toBe("manager");expect(r?.teams[0]?.management[0]?.status).toBe("active");expect(JSON.stringify(r)).not.toContain("secret");});
