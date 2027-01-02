import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {agendaRole,flagTight,listWeekRides}=await import("./agenda");
const {getDashboard}=await import("../dashboard");
const at=(id:string,hour:string,durationS:number|null=1800,status="confirmed",extra={})=>({id,pickupAt:new Date("2026-12-24T"+hour+":00Z"),durationS,status,...extra});
const D="11111111-1111-1111-1111-111111111111";
beforeEach(()=>db.reset());
describe("engagements de conduite",()=>{
 it("ne traite ni brouillon ni devis comme réservé",()=>{
  expect(agendaRole({status:"draft"})).toBe("provisional");
  expect(agendaRole({status:"quoted"})).toBe("provisional");
 });
 it("distingue recherche, délégation, historique et conduite",()=>{
  expect(agendaRole({status:"confirmed",networkPending:true})).toBe("network");
  expect(agendaRole({status:"accepted",drivenByMe:false})).toBe("delegated");
  expect(agendaRole({status:"completed",drivenByMe:false})).toBe("closed");
  expect(agendaRole({status:"cancelled"})).toBe("closed");
  expect(agendaRole({status:"no_show"})).toBe("closed");
  expect(agendaRole({status:"on_board",drivenByMe:true})).toBe("driving");
  expect(agendaRole({status:"unknown"})).toBe("unknown");
 });
 it("ignore les dossiers non roulés et les courses closes dans le calcul",()=>{
  const rides=[at("draft","07:50",9000,"draft"),at("done","08:00",9000,"completed"),at("shared","08:05",9000,"accepted",{drivenByMe:false}),at("network","08:10",9000,"confirmed",{networkPending:true}),at("mine","08:30")];
  expect([...flagTight(rides)]).toEqual([]);
 });
 it("repère un enchaînement imbriqué même si le trajet intermédiaire est court",()=>{
  const rides=[at("long","08:00",7200),at("short","08:30",300),at("third","09:15",300),at("free","10:15",300)];
  expect([...flagTight(rides)]).toEqual(["short","third"]);
 });
 it("ne bloque pas un trajet dont la durée se termine pile avant la marge",()=>{
  expect([...flagTight([at("a","08:00",1800),at("b","08:45")])]).toEqual([]);
 });
});
const row={id:"b1",reference:"RV-1",pickup_at:"2026-12-24T08:00:00Z",pickup_address:"A",dropoff_address:"B",status:"confirmed",total_cents:5000,client_name:null,is_owner:true,duration_s:1800,driven_by_me:false,network_pending:false};
it("soumet uniquement la session du chauffeur et distingue l'attribution réelle dans son agenda",async()=>{
 db.replies.push([[row,{...row,id:"b2",driven_by_me:true,network_pending:true}]]);
 const result=await listWeekRides(D,"2026-12-21",true);
 expect(result[0]).toMatchObject({drivenByMe:false});
 expect(result[1]).toMatchObject({drivenByMe:true,networkPending:true});
 expect(db.calls[0]?.userId).toBe(D);
 expect(db.calls[0]?.queries[0]?.text).toContain("COALESCE(b.assigned_driver_id, b.owner_driver_id)");
 expect(db.calls[0]?.queries[0]?.text).toContain("app.booking_network_requested(b.id)");
});
it("transmet le rôle de conduite au cockpit depuis la même requête RLS",async()=>{
 db.replies.push([[row],[],[],[],[]]);
 const d=await getDashboard(D,new Date("2026-12-24T08:00:00Z"),true);
 expect(d.today[0]).toMatchObject({drivenByMe:false});
 expect(db.calls[0]?.queries[0]?.text).toContain("COALESCE(b.assigned_driver_id, b.owner_driver_id)");
});
it("signale une conduite chevauchant une absence, même si le départ précède minuit",async()=>{
 const {flagAbsenceConflicts}=await import("./agenda");
 const ride=at("nuit","22:50",3600);
 const absence={startsAt:new Date("2026-12-24T23:00:00Z"),endsAt:new Date("2026-12-25T23:00:00Z")};
 expect([...flagAbsenceConflicts([ride,at("devis","23:05",1800,"quoted")],[absence])]).toEqual(["nuit"]);
});
