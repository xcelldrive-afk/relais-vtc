import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const D="11111111-1111-1111-1111-111111111111",now=new Date("2026-12-24T08:00:00Z");
beforeEach(()=>db.reset());
it("valide les filtres et conserve recherche et pagination",async()=>{
 const {parseOwnerShares,ownerSharesHref}=await import("./pilot-owner-followup");
 expect(parseOwnerShares({etat:["actives"],q:["a"],page:"-1"})).toEqual({filter:"suivre",q:"",page:1});
 expect(ownerSharesHref({filter:"reprendre",q:"Gare",page:2})).toBe("/espace/propositions/partages?etat=reprendre&q=Gare&page=2");
});
it("sépare offre déposée, expiration et début passé sans mutation",async()=>{
 const {offeredShareTiming}=await import("./pilot-owner-followup");
 const pickup=new Date("2026-12-24T12:00:00Z");
 expect(offeredShareTiming(pickup,new Date("2026-12-24T08:00:00Z"),now)).toBe("expired");
 expect(offeredShareTiming(pickup,new Date("2026-12-24T09:00:00Z"),now)).toBe("soon");
 expect(offeredShareTiming(pickup,new Date("2026-12-24T11:00:00Z"),now)).toBe("open");
 expect(offeredShareTiming(now,new Date("2026-12-24T11:00:00Z"),now)).toBe("past");
});
it("lit les métadonnées de la dernière offre du seul détenteur, avec counts avant pagination",async()=>{
 const {getPilotOwnerShares}=await import("./pilot-owner-followup");
 db.replies.push([[{data:{counts:{open:1,soon:1,expired:1,assigned:1,returned:1,withdrawn:1,closed:1,past:1,review:1},matched:2,items:[{id:"fictif",reference:"RV-2612-000042",pickup_at:"2026-12-24T12:00:00Z",pickup_address:"A",dropoff_address:"B",state:"expired",targeted:true,commission_bp:1500,expires_at:"2026-12-24T08:00:00Z",withdrawn_late:false}]}}]]);
 const r=await getPilotOwnerShares(D,{filter:"reprendre",q:" 50%_ ",page:2},now);
 expect(r.items[0]).toMatchObject({reference:"RV-2612-000042",state:"expired",commissionBp:1500,targeted:true,expiresAt:new Date("2026-12-24T08:00:00Z")});
 expect(r.counts.expired).toBe(1);expect(r.matched).toBe(2);
 expect(db.calls[0]?.userId).toBe(D);
 const q=db.calls[0]!.queries[0]!;
 expect(q.text).toContain("b.owner_driver_id");expect(q.text).toContain("s.from_driver_id");
 expect(q.text).toContain("s.accepted_by");expect(q.text).toContain("b.assigned_driver_id");
 expect(q.text).toContain("s.withdrawn_at");expect(q.text).not.toMatch(/withdraw_reason|client_name|passenger|phone|email/i);
 expect(q.text).not.toMatch(/UPDATE|INSERT|DELETE/i);expect(q.values).toContain("%50\\%\\_%");expect(q.values).toContain(30);expect(q.values).toContain(now.toISOString());
});
it("lecture indisponible distincte de zéro",async()=>{
 const {getPilotOwnerShares}=await import("./pilot-owner-followup");
 db.replies.push([[]]);await expect(getPilotOwnerShares(D,{filter:"suivre",q:"",page:1},now)).rejects.toThrow();
});
it("une demande réseau non attribuée n’est pas un engagement de conduite lors du contrôle indicatif",async()=>{
 const {checkOfferAgenda}=await import("../dispatch/offer-agenda");
 db.replies.push([[],[]]);
 await checkOfferAgenda(D,[{shareId:"fictif",pickupAt:new Date("2026-12-24T11:00:00Z")}]);
 expect(db.calls[0]?.queries[1]?.text).toContain("app.booking_network_requested(b.id) IS FALSE");
 expect(db.calls[0]?.queries[1]?.text).toContain("b.assigned_driver_id IS NOT NULL");
});
it("reprend la limite d'une heure de la règle existante pour le bouton de partage",async()=>{
 const {shareWindowStatus}=await import("./pilot-owner-followup");
 expect(shareWindowStatus(now,now)).toBe("past");
 expect(shareWindowStatus(new Date("2026-12-24T09:00:00Z"),now)).toBe("too_late");
 expect(shareWindowStatus(new Date("2026-12-24T09:00:01Z"),now)).toBe("available");
});
