import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {adminCommissionPreview} from "./commission-preview";
const admin="11111111-1111-4111-8111-111111111111",ref="RV-2612-000042";
const sample={state:"estimated",total_cents:7000,stripe_cents:130,platform_cents:344,sharer_cents:1031,driver_cents:5495,commission_bp:1500,platform_bp:500,session_id:"secret"};
beforeEach(()=>db.reset());
describe("simulation de répartition",()=>{
 it("lit la projection sous identité admin sans exposer de secrets",async()=>{
  db.replies.push([[{data:sample}]]);const r=await adminCommissionPreview(admin,ref);
  expect(r).toEqual({state:"estimated",totalCents:7000,stripeCents:130,platformCents:344,sharerCents:1031,driverCents:5495,waitingCents:0,commissionBp:1500,platformBp:500});
  expect(db.calls[0]?.userId).toBe(admin);expect(db.calls[0]?.queries[0]?.values).toEqual([ref]);
 });
 it.each([null,{state:"unverified"},{state:"review"}])("ne fabrique aucun montant: %j",async data=>{
  db.replies.push([[{data}]]);expect(await adminCommissionPreview(admin,ref)).toEqual(data??{state:"unavailable"});
 });
 it.each([{driver_cents:5496},{sharer_cents:-1},{commission_bp:300},{platform_bp:1200},{state:"unknown"},{total_cents:0},{waiting_cents:-1},{waiting_cents:7000}])("refuse une projection incohérente %j",async patch=>{
  db.replies.push([[{data:{...sample,...patch}}]]);await expect(adminCommissionPreview(admin,ref)).rejects.toThrow();
 });
 it("attente facturée : comprise dans le total, donnée à part",async()=>{
  db.replies.push([[{data:{...sample,state:"recorded",total_cents:9000,waiting_cents:2000,stripe_cents:160,platform_cents:442,sharer_cents:1326,driver_cents:7072}}]]);
  expect(await adminCommissionPreview(admin,ref)).toMatchObject({state:"recorded",totalCents:9000,waitingCents:2000,driverCents:7072});
 });
 it("compte la commission nulle sans retirer les frais plateforme",async()=>{
  db.replies.push([[{data:{...sample,commission_bp:0,sharer_cents:0,driver_cents:6526}}]]);
  expect(await adminCommissionPreview(admin,ref)).toMatchObject({state:"estimated",sharerCents:0,platformCents:344,driverCents:6526});
 });
});
