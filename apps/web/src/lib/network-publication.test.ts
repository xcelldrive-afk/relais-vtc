import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {getPassengerPublication,getOwnerPublication,getNetworkQuoteReview}=await import("./network-publication");
const id="11111111-1111-4111-8111-111111111111",ref="RV-2612-004200";
const item={id,company:"Chauffeur fictif",total_cents:6500,available:true};
const base={state:"open",expires_at:"2026-12-23T09:30:00Z",selected_id:null,selected_at:null,reference:ref,pickup:"Gare",dropoff:"Aéroport",pickup_at:"2026-12-24T11:00:00Z",category:"berline",items:[item]};
beforeEach(()=>db.reset());
describe("lecture de propositions publiées",()=>{
 it("n'expose pas les montants nets ni la commission, même en cas de champ SQL supplémentaire",async()=>{
  db.replies.push([[{data:{...base,commission_bp:500,items:[{...item,net_cents:6058,driver_phone:"+33600000002"}]}}]]);
  expect(await getPassengerPublication(id,ref)).toEqual(base);
  expect(db.calls[0]?.userId).toBe(id);
 });
 it("un prix invalide interrompt la lecture",async()=>{
  db.replies.push([[{data:{...base,items:[{...item,total_cents:-1}]}}]]);
  await expect(getPassengerPublication(id,ref)).rejects.toThrow();
 });
 it("lit une publication distincte pour le propriétaire",async()=>{
  const owner={state:"ready",expires_at:base.expires_at,selected_id:null,selected_at:null,round_id:id,published_at:null,items:[{...item,published:false}]};
  db.replies.push([[{data:owner}]]);expect(await getOwnerPublication(id,ref)).toEqual(owner);
 });
});

const selectedReview={invite_id:id,company:"Chauffeur fictif",total_cents:6500,state:"checked",owner_reviewed_at:"2026-12-23T09:10:00Z",admin_checked_at:"2026-12-23T09:11:00Z"};
it("le compte passager ne reçoit jamais les anciens montants ni les revenus internes",async()=>{
 db.replies.push([[{data:{...selectedReview,price_changed:true,current_cents:7000,commission_bp:500,net_cents:6058,driver_id:id}}]]);
 expect(await getNetworkQuoteReview(id,ref,"passenger")).toEqual(selectedReview);
});
it("le référent voit l’écart de prix et le contrôle enregistré",async()=>{
 const result={...selectedReview,price_changed:true,current_cents:7000};db.replies.push([[{data:result}]]);
 expect(await getNetworkQuoteReview(id,ref,"private")).toEqual(result);
});
it("le passager ne voit que les deux prix TTC et l'état de son accord de remplacement",async()=>{
 const reprice={previous_cents:7000,new_cents:6500,state:"ready",consented_at:null};
 db.replies.push([[{data:{...selectedReview,reprice:{...reprice,passenger_user_id:id,original_price_id:id,commission_bp:500,net_cents:6058}}}]]);
 expect(await getNetworkQuoteReview(id,ref,"passenger")).toEqual({...selectedReview,reprice});
});
