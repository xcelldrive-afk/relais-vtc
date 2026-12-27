import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {classifyMission,makeAssistanceOverview,parseAssistanceQuery,readAssistanceOverview,type AssistanceMissionRow} from "./assistance-overview";
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222";
const now=new Date("2026-12-24T10:00:00Z");
const base:AssistanceMissionRow={bookingId:B,reference:"RV-2612-000042",company:"Assisteur fictif",fileNumber:"TEST-1",pickupAt:new Date("2026-12-24T12:00:00Z"),status:"confirmed",totalCents:8000,driver:null,completedAt:null,dueOn:null,paidOn:null};
const done={...base,status:"completed",pickupAt:new Date("2026-12-10T10:00:00Z"),completedAt:new Date("2026-12-10T12:00:00Z"),dueOn:"2026-12-24"};
describe("suivi des missions",()=>{
 it.each([
 [{}, "planned"],
 [{pickupAt:new Date("2026-12-24T09:00:00Z")}, "review"],
 [{status:"en_route",pickupAt:new Date("2026-12-24T09:00:00Z")},"underway"],
 [{status:"cancelled"},"closed"],
 [{status:"no_show"},"closed"],
 [{...done,dueOn:"2026-12-23"},"late"],
 [done,"due"],
 [{...done,dueOn:"2026-12-31"},"due"],
 [{...done,dueOn:"2027-01-01"},"pending"],
 [{...done,paidOn:"2026-12-24"},"paid"],
 [{...done,dueOn:null},"review"],
 [{...done,totalCents:null},"review"],
 [{...done,completedAt:null},"review"],
 [{...done,paidOn:"2026-12-25"},"review"],
 [{...base,paidOn:"2026-12-23"},"review"],
 [{...base,status:"cancelled",paidOn:"2026-12-23"},"review"],
 [{status:"inconnu"},"review"],
 ] as const)("classe sans fausse certitude %j", (patch,state)=>expect(classifyMission({...base,...patch},now).bucket).toBe(state));
 it("ne considère pas l'absence de chauffeur affiché comme une absence d'attribution",()=>{
 expect(classifyMission(base,now).bucket).toBe("planned");
 expect(classifyMission({...base,status:"accepted",driver:null},now).bucket).toBe("planned");
 });
 it("calcule les montants connus seulement, sans prendre les notes de paiement pour un encaissement",()=>{
 const r=makeAssistanceOverview([done,{...done,bookingId:"2",totalCents:null},{...done,bookingId:"3",paidOn:"2026-12-24"},{...base,bookingId:"4",status:"cancelled"}],parseAssistanceQuery("all","1"),now);
 expect(r.unpaid).toEqual({count:2,knownCount:1,knownCents:8000});
 expect(r.counts.paid).toBe(1);expect(r.counts.review).toBe(1);
 });
 it("regroupe les missions terminées sans règlement noté par assisteur, sans faire d'addition trompeuse",()=>{
 const r=makeAssistanceOverview([{...done,company:"Alpha",dueOn:"2026-12-23"},{...done,company:"Alpha",bookingId:"2",totalCents:null},{...done,company:"Beta",bookingId:"3",paidOn:"2026-12-24"}],parseAssistanceQuery("all","1"),now);
 expect(r.companies).toEqual([{company:"Alpha",count:2,knownCount:1,knownCents:8000,late:1}]);
 });
 it("filtre avant pagination et conserve les compteurs du périmètre",()=>{
 const list=Array.from({length:45},(_,i)=>({...base,bookingId:String(i),reference:"RV-"+i,status:i<25?"confirmed":"cancelled"}));
 const r=makeAssistanceOverview(list,parseAssistanceQuery("planned","2"),now);
 expect(r.counts.all).toBe(45);expect(r.counts.planned).toBe(25);expect(r.items.length).toBe(5);expect(r.page).toBe(2);
 expect(makeAssistanceOverview(list,parseAssistanceQuery("closed","9999"),now).page).toBe(1);
 });
 it("bascule au fuseau Paris pour les délais",()=>{
 expect(classifyMission({...done,dueOn:"2026-12-24"},new Date("2026-12-24T23:15:00Z")).bucket).toBe("late");
 });
 it("signale la limite existante de 500 dossiers",()=>{
 expect(makeAssistanceOverview(Array.from({length:500},(_,i)=>({...base,bookingId:String(i)})),parseAssistanceQuery(null,null),now).capped).toBe(true);
 });
});
describe("lecture admin",()=>{
 beforeEach(()=>db.reset());
 it("conserve un montant absent et ne lit que les champs opérationnels",async()=>{
 db.replies.push([[{booking_id:B,reference:base.reference,company_name:"Fictif",file_number:"TEST",pickup_at:"2026-12-24T12:00:00Z",status:"completed",total_cents:null,driver_company:null,completed_at:"2026-12-24T13:00:00Z",due_on:"2027-01-24",paid_on:null,beneficiary_phone:"secret"}]]);
 const r=await readAssistanceOverview(A,parseAssistanceQuery("all","1"),now);
 expect(db.calls[0]?.userId).toBe(A);expect(db.calls[0]?.queries[0]?.text).toContain("app.admin_list_missions()");
 expect(db.calls[0]?.queries[0]?.text).not.toContain("SELECT *");
 expect(r.items[0]?.mission.totalCents).toBeNull();expect(JSON.stringify(r)).not.toContain("secret");
 });
 it("ne transforme pas une lecture échouée en zéro dossier",async()=>{db.replies.push(new Error("offline"));await expect(readAssistanceOverview(A,parseAssistanceQuery("all","1"),now)).rejects.toThrow("offline");});
});
