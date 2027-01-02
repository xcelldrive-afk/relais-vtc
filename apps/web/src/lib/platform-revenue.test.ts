import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {parsePlatformRevenueMonth,readPlatformRevenue,buildPlatformRevenueCsv}=await import("./platform-revenue");
const D="11111111-1111-4111-8111-111111111111",NOW=new Date("2026-12-31T23:10:00Z");
const received={platform:"sixt_ride",completed:"2",open:"1",cancelled:"1",no_show:"1",missing_amount:"0",net_cents:"7900"};
const other={platform:"trip_com",completed:"1",open:"2",cancelled:"0",no_show:"0",missing_amount:"0",net_cents:"4000"};
beforeEach(()=>db.reset());
describe("relevé mensuel des plateformes du chauffeur",()=>{
 it("année et mois Paris, fenêtre des douze derniers mois",()=>{
  expect(parsePlatformRevenueMonth(undefined,NOW)).toBe("2027-01");
  expect(parsePlatformRevenueMonth("2026-02",NOW)).toBe("2026-02");
  for(const v of ["2026-01","2027-02","2027-1","",["2027-01"],null])expect(parsePlatformRevenueMonth(v,NOW)).toBeNull();
 });
 it("agrège seulement ses dossiers plateforme du mois, prix de base NET des courses terminées",async()=>{
  db.replies.push([[received,other]]);
  const r=await readPlatformRevenue(D,"2026-12",NOW),q=db.calls[0]!.queries[0]!;
  expect(db.calls[0]!.userId).toBe(D);
  expect(q.text).toContain("b.owner_driver_id =");
  expect(q.text).toContain("b.source = 'platform'");
  expect(q.text).toContain("b.platform IS NOT NULL");
  expect(q.text).toContain("GROUP BY b.platform");
  expect(q.text).toContain("Europe/Paris");
  expect(q.text).toContain("b.status = 'completed'");
  expect(q.text).not.toContain("waiting_billed_cents");
  expect(q.text).not.toContain("platform_ref");
  expect(q.values).toContain("2026-12-01");
  expect(q.values).toContain("2027-01-01");
  expect(r.rows).toEqual([{platform:"sixt_ride",completed:2,open:1,cancelled:1,noShow:1,missingAmount:0,netCents:7900},{platform:"trip_com",completed:1,open:2,cancelled:0,noShow:0,missingAmount:0,netCents:4000}]);
  expect(r.totals).toEqual({completed:3,open:3,cancelled:1,noShow:1,missingAmount:0,netCents:11900});
 });
 it("un montant absent rend la ligne et le total incomplets, pas faux zéro",async()=>{
  db.replies.push([[{...received,missing_amount:"1",net_cents:"3700"},other]]);
  const r=await readPlatformRevenue(D,"2026-12",NOW);
  expect(r.rows[0]).toMatchObject({missingAmount:1,netCents:null});
  expect(r.totals).toMatchObject({missingAmount:1,netCents:null});
  const csv=buildPlatformRevenueCsv(r);
  expect(csv).toContain("INCOMPLET");
  expect(csv).not.toContain("37,00");
 });
 it("vrai mois vide = zéros distincts d'une panne et mois invalide sans lecture",async()=>{
  await expect(readPlatformRevenue(D,"2027-02",NOW)).rejects.toThrow("Mois invalide");
  expect(db.calls).toHaveLength(0);
  db.replies.push([[]]);expect(await readPlatformRevenue(D,"2027-01",NOW)).toEqual({month:"2027-01",rows:[],totals:{completed:0,open:0,cancelled:0,noShow:0,missingAmount:0,netCents:0}});
  db.replies.push([null]);await expect(readPlatformRevenue(D,"2027-01",NOW)).rejects.toThrow("Relevé indisponible");
 });
 it.each([{rows:[{...received,platform:"inconnu"}]},{rows:[received,received]},{rows:[{...received,missing_amount:"3"}]},{rows:[{...received,net_cents:"-3"}]}])("rejette les lignes incohérentes",async({rows})=>{
  db.replies.push([rows]);
  await expect(readPlatformRevenue(D,"2026-12",NOW)).rejects.toThrow("Relevé indisponible");
 });
 it("CSV agrégé, montant en centimes exact et mentions de prudence",async()=>{
  db.replies.push([[received,other]]);
  const csv=buildPlatformRevenueCsv(await readPlatformRevenue(D,"2026-12",NOW));
  expect(csv).toContain("SIXT ride;2;1;1;1;0;79,00");
  expect(csv).toContain("Trip.com;1;2;0;0;0;40,00");
  expect(csv).toContain("TOTAL;3;3;1;1;0;119,00");
  expect(csv).toContain("Aucun encaissement confirmé");
  expect(csv).not.toContain("Adresse");
 });
});

it("garde les deux marques WEBY distinctes dans le relevé, sans présumer le règlement",async()=>{
 db.replies.push([[{...received,platform:"city_airport_taxis",completed:"1",open:"0",cancelled:"0",no_show:"0",net_cents:"4200"},{...other,platform:"airports_taxi_transfers",open:"0",net_cents:"4700"}]]);
 const report=await readPlatformRevenue(D,"2026-12",NOW);
 expect(report.rows.map(r=>[r.platform,r.netCents])).toEqual([["city_airport_taxis",4200],["airports_taxi_transfers",4700]]);
 expect(report.totals).toMatchObject({completed:2,netCents:8900});
 const csv=buildPlatformRevenueCsv(report);
 expect(csv).toContain("City Airport Taxis (WEBY);1;0;0;0;0;42,00");
 expect(csv).toContain("Airports Taxi Transfers (WEBY);1;0;0;0;0;47,00");
 expect(csv).toContain("Aucun encaissement confirmé");
});
