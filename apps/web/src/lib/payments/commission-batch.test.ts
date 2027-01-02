import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
import {adminCommissionPreviews} from "./commission-preview";
const admin="11111111-1111-4111-8111-111111111111",a="RV-2612-000042",b="RV-2612-000043",c="RV-2612-000044";
const sample={state:"estimated",total_cents:7000,stripe_cents:130,platform_cents:344,sharer_cents:1031,driver_cents:5495,commission_bp:1500,platform_bp:500};
beforeEach(()=>db.reset());
describe("contrôle du registre par page",()=>{
 it("déduplique les références et les lit sous identité admin en une requête",async()=>{
  db.replies.push([[{reference:a,data:sample},{reference:b,data:{state:"review"}},{reference:c,data:sample}]]);
  const r=await adminCommissionPreviews(admin,[a,b,a,"invalide"]);
  expect(db.calls).toHaveLength(1);expect(db.calls[0]?.userId).toBe(admin);
  expect(db.calls[0]?.queries[0]?.values).toEqual([[a,b]]);
  expect(r).toEqual({[a]:{state:"estimated",totalCents:7000,stripeCents:130,platformCents:344,sharerCents:1031,driverCents:5495,commissionBp:1500,platformBp:500,waitingCents:0},[b]:{state:"review"}});
 });
 it("une réponse manquante ou incohérente ne devient pas un montant",async()=>{
  db.replies.push([[{reference:a,data:{...sample,driver_cents:1}},{reference:b,data:sample},{reference:b,data:sample}]]);
  expect(await adminCommissionPreviews(admin,[a,b,c])).toEqual({[a]:{state:"unavailable"},[b]:{state:"unavailable"},[c]:{state:"unavailable"}});
 });
 it("ne lance pas de requête vide",async()=>{expect(await adminCommissionPreviews(admin,[])).toEqual({});expect(db.calls).toHaveLength(0);});
 it("une panne rend chaque contrôle indisponible",async()=>{db.replies.push(Error("offline"));expect(await adminCommissionPreviews(admin,[a,b])).toEqual({[a]:{state:"unavailable"},[b]:{state:"unavailable"}});});
});
