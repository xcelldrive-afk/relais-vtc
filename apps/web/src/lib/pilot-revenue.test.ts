import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const D="11111111-1111-1111-1111-111111111111",now=new Date("2026-12-31T23:30:00Z");
beforeEach(()=>db.reset());
it("calcule 12 mois Paris avec données distinctes, sans additionner factures et registre",async()=>{
 const {getPilotRevenueReport}=await import("./pilot-revenue");
 db.replies.push([[{month:"2027-01",driven:2,shared_out:1}], [{month:"2027-01",driver_cents:"5495",sharer_cents:"1031",driver_bookings:"1",sharer_bookings:"1"}], [{month:"2027-01",invoice_cents:"7000",invoice_count:"1"}]]);
 const r=await getPilotRevenueReport(D,now);
 expect(r).toHaveLength(12);expect(r[0]?.month).toBe("2026-02");
 expect(r.at(-1)).toEqual({month:"2027-01",driven:2,sharedOut:1,driverCents:5495,sharerCents:1031,driverBookings:1,sharerBookings:1,invoiceCents:7000,invoiceCount:1});
 expect(r[0]).toMatchObject({driverCents:0,sharerCents:0,invoiceCents:0});
 expect(db.calls[0]?.userId).toBe(D);
 const [ride,ledger,docs]=db.calls[0]!.queries;
 for(const q of [ride,ledger,docs]){
  expect(q?.values).toContain("2026-02-01");expect(q?.values).toContain("2027-02-01");expect(q?.text).toContain("Europe/Paris");
 }
 expect(ledger?.text).toContain("tx.test_mode");
 expect(ledger?.text).toContain("a.owner_id");
 // Client absent : la part due est au registre, elle compte dans les revenus.
 expect(ledger?.text).toContain("b.status IN ('completed','no_show')");
 expect(ledger?.text).toContain("count(DISTINCT");
 expect(docs?.text).toContain("d.test_mode");
 expect(docs?.text).toContain("d.issuer_driver_id");
});
it("une erreur de lecture et un nombre invalide ne deviennent jamais zéro",async()=>{
 const {getPilotRevenueReport}=await import("./pilot-revenue");
 db.replies.push(new Error("base"),[[],[{month:"2027-01",driver_cents:"NaN",sharer_cents:0,driver_bookings:0,sharer_bookings:0}],[]]);
 await expect(getPilotRevenueReport(D,now)).rejects.toThrow();
 await expect(getPilotRevenueReport(D,now)).rejects.toThrow();
});
it("exporte le même rapport en CSV français, libellé test sans preuve de paiement",async()=>{
 const {buildPilotRevenueCsv}=await import("./pilot-revenue");
 const result=buildPilotRevenueCsv([{month:"2027-01",driven:2,sharedOut:1,driverCents:5495,sharerCents:1031,driverBookings:1,sharerBookings:1,invoiceCents:7000,invoiceCount:1}]);
 expect(result.startsWith("\uFEFF")).toBe(true);
 expect(result).toContain("Registre conduite test (EUR)");
 expect(result).toContain("Factures test (EUR TTC)");
 expect(result).toContain("2027-01;2;1;54,95;10,31;1;1;70,00;1;");
 expect(result).toContain("Aucun encaissement confirmé");
});
it("une facture de test sans montant ne doit pas devenir une facture de zéro euro",async()=>{
 const {getPilotRevenueReport}=await import("./pilot-revenue");
 db.replies.push([[],[],[]]);
 await getPilotRevenueReport(D,now);
 expect(db.calls[0]?.queries[2]?.text).toContain("count(*) = count(d.amount_cents)");
});
