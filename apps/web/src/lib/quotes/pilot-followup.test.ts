import {beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const D="11111111-1111-1111-1111-111111111111",now=new Date("2026-12-24T08:00:00Z");
beforeEach(()=>db.reset());
it("valide les filtres et préserve recherche et page",async()=>{
 const {parseQuoteFollowup,quoteFollowupHref}=await import("./pilot-followup");
 expect(parseQuoteFollowup({etat:["actifs"],q:["a"],page:"-1"})).toEqual({filter:"suivre",q:"",page:1});
 expect(quoteFollowupHref({filter:"liens",q:"ACME",page:2})).toBe("/espace/courses/devis?etat=liens&q=ACME&page=2");
});
it("lit les métadonnées des seuls devis détenus, jamais le jeton et compte avant pagination",async()=>{
 const {getPilotQuoteFollowup}=await import("./pilot-followup");
 db.replies.push([[{data:{counts:{prepare:1,open:2,soon:1,expired:1,revoked:0,past:1,review:0},matched:2,items:[{id:"fictif",reference:"RV-2612-000042",client_name:"Client fictif",pickup_at:"2026-12-24T12:00:00Z",pickup_address:"A",dropoff_address:"B",total_cents:"7000",state:"soon",expires_at:"2026-12-24T09:00:00Z"}]}}]]);
 const r=await getPilotQuoteFollowup(D,{filter:"liens",q:" 50%_ ",page:2},now);
 expect(r.items[0]).toMatchObject({reference:"RV-2612-000042",state:"soon",totalCents:7000,expiresAt:new Date("2026-12-24T09:00:00Z")});
 expect(r.counts.open).toBe(2);expect(r.matched).toBe(2);
 expect(db.calls[0]?.userId).toBe(D);
 const q=db.calls[0]!.queries[0]!;
 expect(q.text).toContain("b.owner_driver_id");expect(q.text).toContain("b.status = 'quoted'");
 expect(q.text).toContain("q.accepted_at");expect(q.text).toContain("q.revoked_at");
 expect(q.text).not.toContain("token_hash");expect(q.values).toContain("%50\\%\\_%");expect(q.values).toContain(30);
 expect(q.values).toContain(now.toISOString());
});
it("lecture indisponible ne signifie pas aucun devis",async()=>{
 const {getPilotQuoteFollowup}=await import("./pilot-followup");
 db.replies.push([[]]);await expect(getPilotQuoteFollowup(D,{filter:"suivre",q:"",page:1},now)).rejects.toThrow();
});
it("le panneau de fiche ne propose pas de créer un lien pour une course passée ou une acceptation incohérente",async()=>{
 const {quoteSenderStatus}=await import("./pilot-followup");
 expect(quoteSenderStatus(new Date("2026-12-24T08:00:00Z"),null,now)).toBe("past");
 expect(quoteSenderStatus(new Date("2026-12-24T09:00:00Z"),{acceptedAt:now,revoked:false,expiresAt:now},now)).toBe("review");
 expect(quoteSenderStatus(new Date("2026-12-24T09:00:00Z"),{acceptedAt:null,revoked:false,expiresAt:now},now)).toBe("expired");
 expect(quoteSenderStatus(new Date("2026-12-24T09:00:00Z"),{acceptedAt:null,revoked:true,expiresAt:new Date("2026-12-24T09:00:00Z")},now)).toBe("revoked");
});
it("un lien non révoqué doit prévaloir sur les anciens liens à date de création identique",async()=>{
 const {getPilotQuoteFollowup}=await import("./pilot-followup");
 const {getBookingQuote}=await import("./quotes");
 db.replies.push([[{data:{counts:{prepare:0,open:0,soon:0,expired:0,revoked:0,past:0,review:0},matched:0,items:[]}}]],[[],[]]);
 await getPilotQuoteFollowup(D,{filter:"suivre",q:"",page:1},now);
 await getBookingQuote(D,"22222222-2222-2222-2222-222222222222");
 expect(db.calls[0]?.queries[0]?.text).toContain("(q.revoked_at IS NULL) DESC");
 expect(db.calls[1]?.queries[0]?.text).toContain("(revoked_at IS NULL) DESC");
});
it("un statut quoted ne prétend jamais qu'un devis a été envoyé",async()=>{
 const {STATUS_LABELS}=await import("../booking-labels");
 const {clientStatusText}=await import("../tracking");
 expect(STATUS_LABELS.quoted).toBe("Devis à suivre");
 expect(clientStatusText("quoted").title).toBe("Devis à valider");
 expect(clientStatusText("quoted").detail).toContain("si vous n’avez pas reçu le lien");
});
