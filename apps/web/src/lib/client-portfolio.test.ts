import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const { getClientPortfolio, parsePortfolioPage }=await import("./client-portfolio");
const id="11111111-1111-1111-1111-111111111111";
beforeEach(()=>db.reset());
describe("portefeuille commercial chauffeur",()=>{
  it.each([undefined,"0","-1","1e4",["2"],"1000000"])("page non valide %j",p=>expect(parsePortfolioPage(p)).toBe(1));
  it("agrège toutes les courses terminées, y compris partagées, et uniquement les commissions inscrites en test",async()=>{
    db.replies.push([[{data:{summary:{clients:2,completed:3,gross_cents:"20000",commission_cents:"1031"},matched:2,items:[
      {id:"c1",full_name:"Client fictif",phone:null,email:null,company:null,rides:2,completed:2,gross_cents:"14000",commission_cents:"1031",link_status:"linked"},
      {id:"c2",full_name:"Autre fictif",phone:null,email:null,company:null,rides:1,completed:1,gross_cents:"6000",commission_cents:"0",link_status:"unlinked"}
    ]}}]]);
    const result=await getClientPortfolio(id);
    expect(result.summary).toEqual({clients:2,completed:3,grossCents:20000,commissionCents:1031});
    expect(result.items[0]).toMatchObject({linkStatus:"linked",grossCents:14000,commissionCents:1031});
    expect(result.items[1]).toMatchObject({linkStatus:"unlinked",commissionCents:0});
    const sql=db.calls[0]!.queries[0]!;
    expect(db.calls[0]!.userId).toBe(id);
    expect(sql.text).toContain("owner_driver_id");
    expect(sql.text).toContain("b.status = 'completed'");
    expect(sql.text).toContain("tx.test_mode");
    expect(sql.text).toContain("sharer_commission");
    expect(sql.text).toContain("app.driver_client_link_state");
  });
  it("recherche paramétrée, caractères joker échappés",async()=>{
    db.replies.push([[{data:{summary:{clients:0,completed:0,gross_cents:0,commission_cents:0},matched:0,items:[]}}]]);
    await getClientPortfolio(id," 50%_off ",2);
    expect(db.calls[0]!.queries[0]!.values).toContain("%50\\%\\_off%");
    expect(db.calls[0]!.queries[0]!.values).toContain(50);
  });
  it("base indisponible ne signifie pas zéro CA",async()=>{
    db.replies.push([[]]);
    await expect(getClientPortfolio(id)).rejects.toThrow("Portefeuille indisponible");
  });
});
