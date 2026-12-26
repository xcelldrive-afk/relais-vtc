import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {adminPayments,parsePaymentView,parsePaymentPage,parsePaymentRef} from "./admin-payments";
const A="11111111-1111-4111-8111-111111111111";
beforeEach(()=>db.reset());
describe("règlements admin",()=>{
 it.each([undefined,"autre",["paid"]])("filtre invalide %j",v=>expect(parsePaymentView(v)).toBe("all"));
 it.each(["0","-1","1e4","99999",["2"]])("page invalide %j",v=>expect(parsePaymentPage(v)).toBe(1));
 it("référence exacte normalisée",()=>{
  expect(parsePaymentRef(" rv-2612-000042 ")).toBe("RV-2612-000042");
  expect(parsePaymentRef("RV-2612-%")).toBeNull();
 });
 it("lecture sous rôle admin et projection sans données sensibles",async()=>{
  db.replies.push([[{data:{counts:{all:1,attention:1,waiting:0,paid:0},validated_cents:0,matched:1,policy_enabled:false,items:[{reference:"RV-2612-000042",pickup_at:"2026-12-25T10:00:00Z",state:"review_required",booking_status:"accepted",price_cents:3825,attempts:[{number:1,state:"review_required",cents:3825,created_at:"2026-12-23T12:00:00Z",expires_at:"2026-12-23T12:45:00Z",paid_at:"2026-12-23T13:00:00Z",local_expired:false,session_id:"cs_test_secret"}],passenger_id:"secret"}]}}]]);
  const r=await adminPayments(A,"attention",2,"RV-2612-000042");
  expect(db.calls[0]?.userId).toBe(A);
  expect(db.calls[0]?.queries[0]?.text).toContain("app.admin_pilot_payments");
  expect(db.calls[0]?.queries[0]?.values).toEqual(["attention",2,"RV-2612-000042"]);
  expect(r.items[0]?.attempts[0]?.number).toBe(1);
  expect(JSON.stringify(r)).not.toContain("secret");
  expect(r.counts.attention).toBe(1);
 });
 it("requête absente : échec explicite, pas de faux zéro",async()=>{
  db.replies.push([[]]);await expect(adminPayments(A,"all",1,null)).rejects.toThrow("Règlements indisponibles");
 });
});
