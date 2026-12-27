import {beforeEach,afterEach,describe,expect,it,vi} from "vitest";
import {PDFDocument} from "pdf-lib";
import {createFakeDb} from "@/test-utils/fake-db";

const user=vi.fn();
const db=createFakeDb();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const ref="RV-2612-000042";
const row={reference:ref,status:"completed",pickup_at:"2026-12-24T11:00:00Z",pickup:"Gare de Nantes",dropoff:"Aéroport fictif",company:"Référent fictif",tracking_token:null};
const call=async(query="reference="+ref+"&page=2")=>(await import("./route")).GET(new Request("http://localhost/passager/courses/recapitulatif?"+query));
const reply=(items:unknown[])=>db.replies.push([[{data:{counts:{past:items.length,upcoming:0},items}}]]);
beforeEach(()=>{db.reset();vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");user.mockResolvedValue({id:"passenger",emailVerified:true,email:"passager@example.test"});});
afterEach(()=>vi.unstubAllEnvs());
describe("récapitulatif informatif privé",()=>{
  it("revalide le compte, ne charge que son historique et renvoie un PDF non financier sans cache",async()=>{
    reply([row]);
    const response=await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="trajet-RV-2612-000042.pdf"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    const pdf=await PDFDocument.load(await response.arrayBuffer());
    expect(pdf.getTitle()).toBe("Récapitulatif de trajet - RV-2612-000042");
    expect(pdf.getPageCount()).toBe(1);
    expect(db.calls[0]?.userId).toBe("passenger");
    expect(db.calls[0]?.queries[0]?.values).toEqual(["past",2]);
  });
  it("accepte une identité téléphone vérifiée",async()=>{
    user.mockResolvedValue({id:"phone-user",verifiedPhone:"+33600000001"});reply([row]);
    expect((await call()).status).toBe(200);
    expect(db.calls[0]?.userId).toBe("phone-user");
  });
  it("refuse avant toute requête une identité non vérifiée",async()=>{
    user.mockResolvedValue({id:"unverified",emailVerified:false,email:"passager@example.test"});
    expect((await call()).status).toBe(401);expect(db.calls).toHaveLength(0);
  });
  it("refuse hors pilote avant même l'authentification",async()=>{
    vi.stubEnv("RELAIS_PILOT","0");vi.stubEnv("VERCEL_GIT_COMMIT_REF","");
    expect((await call()).status).toBe(404);expect(user).not.toHaveBeenCalled();expect(db.calls).toHaveLength(0);
  });
  it.each(["reference=nope","reference="+ref+"&reference="+ref,"reference="+ref+"&page=10000","reference="+ref+"&page=1&page=2"])("rejette les paramètres ambigus ou invalides %s",async(query)=>{
    expect((await call(query)).status).toBe(404);expect(db.calls).toHaveLength(0);
  });
  it.each([[],[{...row,reference:"RV-2612-000043"}],[{...row,status:"accepted"}],[{...row,status:"cancelled"}],[{...row,replacement_reference:"RV-2612-000043"}],[{...row,pickup_at:"invalid"}]].map(items=>({items})))("ne révèle rien hors dossier terminé accessible %#",async({items})=>{
    reply(items);
    const response=await call();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).not.toContain(row.pickup);
  });
  it("distingue la panne de l'absence de dossier sans erreur interne",async()=>{
    db.replies.push([[]]);const response=await call();
    expect(response.status).toBe(503);expect(await response.text()).not.toContain("SELECT");
  });
});
