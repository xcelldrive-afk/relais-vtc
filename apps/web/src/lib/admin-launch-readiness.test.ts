import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...args:Parameters<typeof db.withUser>)=>db.withUser(...args)}));
const {getAdminLaunchReadiness}=await import("./admin-launch-readiness");
const admin="11111111-1111-4111-8111-111111111111";
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_PILOT:"1",RELAIS_PILOT_DB_NAME:"relais_pilote",RELAIS_PILOT_DB_HOST:"ep-pilot.eu-central-1.aws.neon.tech",RELAIS_PILOT_AUTH_URL:"https://ep-pilot.neonauth.eu-central-1.aws.neon.tech/neondb/auth",DATABASE_URL:"postgresql://test:private-fake-password@ep-pilot.eu-central-1.aws.neon.tech/relais_pilote",NEON_AUTH_BASE_URL:"https://ep-pilot.neonauth.eu-central-1.aws.neon.tech/neondb/auth",NEON_AUTH_COOKIE_SECRET:"z".repeat(32)};
const rows={authorized:true,isolated:true,account:true,roundTrips:true,series:true,business:true,network:false,catalog:true,gps:true,payment:true};
beforeEach(()=>db.reset());
describe("diagnostic préparation au lancement",()=>{
 it.each([{VERCEL_ENV:"production"},{RELAIS_PILOT_DB_NAME:"relais"},{RELAIS_PILOT:"0"},{DATABASE_URL:"postgres://x:x@foreign.example/relais_pilote"},{BREVO_API_KEY:"fake-key"}])("ne lit pas la base hors contexte isolé %o",async(part)=>{
  const report=await getAdminLaunchReadiness(admin,{...env,...part});
  expect(report.isolation.state).toBe("blocked");expect(report.schema.every(r=>r.state==="unknown")).toBe(true);expect(db.calls).toHaveLength(0);
 });
 it("distingue présence, absence et état non vérifié sans exposer de valeurs",async()=>{
  db.replies.push([[{...rows,series:null}]]);
  const result=await getAdminLaunchReadiness(admin,{...env,GOOGLE_MAPS_API_KEY:"fake-private-google-key",RELAIS_PILOT_ACCOUNT_BOOKING:"1",RELAIS_PILOT_TRANSPORT_LOOKUP:"1",RELAIS_PILOT_SNCF_OPEN_DATA:"1"});
  expect(result.isolation.state).toBe("present");expect(result.schema.find(r=>r.key==="network")?.state).toBe("missing");expect(result.schema.find(r=>r.key==="series")?.state).toBe("unknown");
  expect(result.settings.find(r=>r.key==="routes")?.state).toBe("configured");expect(result.settings.find(r=>r.key==="rail")?.state).toBe("configured");expect(result.settings.find(r=>r.key==="flight")?.state).toBe("disabled");
  expect(result.settings.find(r=>r.key==="stripe")?.state).toBe("disabled");expect(JSON.stringify(result)).not.toContain("fake-private-google-key");expect(JSON.stringify(result)).not.toContain("private-fake-password");expect(db.calls[0]?.userId).toBe(admin);expect(db.calls[0]?.queries[0]?.text).not.toMatch(/INSERT|UPDATE|DELETE\s+FROM/i);
 });
 it("n'affiche aucun résultat sur une base différente ou un admin non confirmé",async()=>{
  db.replies.push([[{...rows,isolated:false}]],[[{...rows,authorized:false}]]);
  const result=await getAdminLaunchReadiness(admin,env);expect(result.isolation.state).toBe("blocked");expect(result.schema.every(r=>r.state==="unknown")).toBe(true);
  const unauthorized=await getAdminLaunchReadiness(admin,env);expect(unauthorized.isolation.state).toBe("unknown");expect(unauthorized.schema.every(r=>r.state==="unknown")).toBe(true);
 });
 it("une panne SQL ne devient pas un résultat négatif ni un faux diagnostic",async()=>{
  db.replies.push(new Error("erreur privée"));
  const report=await getAdminLaunchReadiness(admin,env);expect(report.isolation.state).toBe("unknown");expect(report.schema.every(r=>r.state==="unknown")).toBe(true);expect(JSON.stringify(report)).not.toContain("erreur privée");
 });
 it("stockage sans région => désactivé même quand toutes les autres variables existent",async()=>{
  db.replies.push([[rows]],[[rows]]);
  const bucket={NEON_STORAGE_ENDPOINT:"https://br-pilot-fixture.storage.c-1.eu-central-1.aws.neon.tech",RELAIS_PILOT_STORAGE_ENDPOINT:"https://br-pilot-fixture.storage.c-1.eu-central-1.aws.neon.tech",NEON_STORAGE_BUCKET:"pilot",RELAIS_PILOT_STORAGE_BUCKET:"pilot",RELAIS_PILOT_STORAGE_ACCESS_KEY_ID:"example",RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY:"different-example"};
  expect((await getAdminLaunchReadiness(admin,{...env,...bucket})).settings.find(r=>r.key==="storage")?.state).not.toBe("configured");
  expect((await getAdminLaunchReadiness(admin,{...env,...bucket,NEON_STORAGE_REGION:"eu-central-1"})).settings.find(r=>r.key==="storage")?.state).toBe("configured");
 });
});

it("distingue le coffre configuré des autorisations de dépôt et vérifie les migrations documentaires",async()=>{
 const bucket={NEON_STORAGE_ENDPOINT:"https://br-pilot-fixture.storage.c-1.eu-central-1.aws.neon.tech",RELAIS_PILOT_STORAGE_ENDPOINT:"https://br-pilot-fixture.storage.c-1.eu-central-1.aws.neon.tech",NEON_STORAGE_BUCKET:"pilot",RELAIS_PILOT_STORAGE_BUCKET:"pilot",NEON_STORAGE_REGION:"eu-central-1",RELAIS_PILOT_STORAGE_ACCESS_KEY_ID:"example",RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY:"example-secret"};
 db.replies.push([[{...rows,driverDocuments:true,vehicleDocuments:false}]],[[{...rows,driverDocuments:true,vehicleDocuments:true}]]);
 const report=await getAdminLaunchReadiness(admin,{...env,...bucket});
 expect(report.schema.find(x=>x.key==="driverDocuments")?.state).toBe("present");expect(report.schema.find(x=>x.key==="vehicleDocuments")?.state).toBe("missing");
 expect(report.settings.find(x=>x.key==="storage")?.state).toBe("configured");expect(report.settings.find(x=>x.key==="driver_docs_upload")?.state).toBe("disabled");expect(report.settings.find(x=>x.key==="vehicle_docs_upload")?.state).toBe("disabled");
 const active=await getAdminLaunchReadiness(admin,{...env,...bucket,RELAIS_PILOT_DRIVER_DOCS:"1",RELAIS_PILOT_VEHICLE_DOCS:"1"});
 expect(active.settings.find(x=>x.key==="driver_docs_upload")?.state).toBe("configured");expect(active.settings.find(x=>x.key==="vehicle_docs_upload")?.state).toBe("configured");
 expect(JSON.stringify(active)).not.toContain("example-secret");expect(db.calls[0]?.queries[0]?.text).toContain("app.admin_review_driver_document");expect(db.calls[0]?.queries[0]?.text).toContain("app.vehicle_document_compliance_v2");
});
