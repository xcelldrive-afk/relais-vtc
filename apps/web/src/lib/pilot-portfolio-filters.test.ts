import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {getClientPortfolio}=await import("./client-portfolio");
const {getClient}=await import("./clients");
const D="11111111-1111-1111-1111-111111111111",C="22222222-2222-2222-2222-222222222222";
const now=new Date("2026-12-31T23:30:00Z");
beforeEach(()=>db.reset());
it("calcule le mois à Paris et le mois précédent au changement d'année",async()=>{
 const {portfolioBounds,parsePortfolioFilters}=await import("./client-portfolio-filters");
 expect(portfolioBounds(parsePortfolioFilters({periode:"mois"}),now)).toEqual({from:"2027-01-01",until:"2027-02-01"});
 expect(portfolioBounds(parsePortfolioFilters({periode:"precedent"}),now)).toEqual({from:"2026-12-01",until:"2027-01-01"});
 expect(portfolioBounds(parsePortfolioFilters({periode:"annee"}),now)).toEqual({from:"2027-01-01",until:"2028-01-01"});
 expect(portfolioBounds(parsePortfolioFilters({}),now)).toEqual({from:null,until:null});
});
it("valide les filtres de la requête et préserve le tri et le rattachement dans les liens",async()=>{
 const {parsePortfolioFilters,portfolioHref}=await import("./client-portfolio-filters");
 expect(parsePortfolioFilters({periode:["mois"],tri:"invalide",compte:"autre"})).toEqual({period:"tout",sort:"ca",account:"tout"});
 const filters=parsePortfolioFilters({periode:"mois",tri:"commissions",compte:"rattaches"});
 expect(portfolioHref("Nom",2,filters)).toBe("/espace/clients?q=Nom&periode=mois&tri=commissions&compte=rattaches&page=2");
});
it("limite les deux agrégats sur les mêmes dates de prise en charge Paris et filtre les comptes avant pagination",async()=>{
 db.replies.push([[{data:{summary:{clients:1,completed:0,gross_cents:0,commission_cents:0},matched:0,items:[]}}]]);
 await getClientPortfolio(D,"",2,undefined,{period:"mois",sort:"commissions",account:"rattaches"},now);
 const q=db.calls[0]!.queries[0]!;
 expect(db.calls[0]?.userId).toBe(D);
 expect(q.values.filter(v=>v==="2027-01-01").length).toBeGreaterThanOrEqual(2);
 expect(q.values.filter(v=>v==="2027-02-01").length).toBeGreaterThanOrEqual(2);
 expect(q.text).toContain("Europe/Paris");
 expect(q.text).toContain("CASE");
 expect(q.text).toContain("link_status = 'linked'");
 expect(q.values).toContain("rattaches");
 expect(q.values).toContain("commissions");
 expect(q.values).toContain(50);
});
it("fiche client : lit la commission inscrite par course, distincte du taux accepté et du prix",async()=>{
 const c={id:C,full_name:"Client fictif",phone:null,email:null,company:null,rides:2,last_ride_at:null};
 const ride={id:"r1",reference:"RV-1",pickup_at:"2026-12-01T10:00:00Z",pickup_address:"A",dropoff_address:"B",status:"completed",total_cents:7000,share_commission_bp:1500,share_status:"accepted"};
 db.replies.push([[c],[{...ride,commission_cents:"1031"},{...ride,id:"r2",commission_cents:null}]]);
 const result=await getClient(D,C);
 expect(result?.history[0]).toMatchObject({totalCents:7000,commissionCents:1031,share:{commissionBp:1500,status:"accepted"}});
 expect(result?.history[1]).toMatchObject({commissionCents:null});
 expect(db.calls[0]!.queries[1]!.text).toContain("tx.test_mode");
 expect(db.calls[0]!.queries[1]!.text).toContain("sharer_commission");
 expect(db.calls[0]!.queries[1]!.text).toContain("a.owner_id");
});
