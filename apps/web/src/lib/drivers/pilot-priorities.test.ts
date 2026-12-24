import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const D="11111111-1111-4111-8111-111111111111";
const NOW=new Date("2026-12-24T11:00:00Z");
const base={id:"22222222-2222-4222-8222-222222222222",reference:"RV-2612-000042",pickup_at:"2026-12-24T10:00:00Z",category:"overdue",total:"7"};
beforeEach(()=>db.reset());
describe("priorités opérationnelles du pilote",()=>{
  it("lit seulement les identifiants et horaires de courses confirmées à vérifier ou non attribuées, dans la session du chauffeur",async()=>{
    db.replies.push([[base,{...base,id:"33333333-3333-4333-8333-333333333333",reference:"RV-2612-000043",category:"network",pickup_at:"2026-12-24T12:00:00Z"}]]);
    const {getPilotDriverPriorities}=await import("./pilot-priorities");
    const result=await getPilotDriverPriorities(D,NOW);
    expect(result).toEqual({total:7,items:[
      {id:base.id,reference:base.reference,pickupAt:new Date(base.pickup_at),category:"overdue"},
      {id:"33333333-3333-4333-8333-333333333333",reference:"RV-2612-000043",pickupAt:new Date("2026-12-24T12:00:00Z"),category:"network"}]});
    expect(db.calls[0]?.userId).toBe(D);
    const q=db.calls[0]!.queries[0]!;
    expect(q.text).toContain("app.booking_network_requested(b.id)");
    expect(q.text).toContain("b.owner_driver_id");
    expect(q.text).toContain("b.assigned_driver_id");
    expect(q.text).toContain("b.status IN ('confirmed','accepted')");
    expect(q.text).toContain("count(*) OVER ()");
    expect(q.text).toContain("LIMIT 6");
    expect(q.values).toContain(NOW.toISOString());
    expect(q.text).not.toContain("pickup_address");
    expect(q.text).not.toContain("client_name");
  });
  it("distingue l'absence de priorités d'une lecture en panne",async()=>{
    const {getPilotDriverPriorities}=await import("./pilot-priorities");
    db.replies.push([[]],new Error("unavailable"));
    expect(await getPilotDriverPriorities(D,NOW)).toEqual({total:0,items:[]});
    await expect(getPilotDriverPriorities(D,NOW)).rejects.toThrow("unavailable");
  });
});
