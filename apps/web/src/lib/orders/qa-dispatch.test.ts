import {describe,expect,it} from "vitest";
import {qaConfig,qaSlot,qaScenario,qaReadiness} from "./qa-dispatch";
const id="11111111-1111-1111-1111-111111111111";
const env={RELAIS_QA_DRIVER_IDS:id,RELAIS_QA_FROM:"2026-12-31T08:00:00Z",RELAIS_QA_UNTIL:"2026-12-31T17:00:00Z",RELAIS_QA_DISPATCH_SECRET:"x".repeat(32)};
describe("Campagne GPS fictive",()=>{
 it("désactivée par défaut, hors fenêtre et sans liste figée",()=>{expect(qaConfig({},Date.parse(env.RELAIS_QA_FROM))).toBeNull();expect(qaConfig(env,Date.parse(env.RELAIS_QA_UNTIL))).toBeNull();expect(qaConfig({...env,RELAIS_QA_DRIVER_IDS:"*"},Date.parse(env.RELAIS_QA_FROM))).toBeNull();});
 it("une seule référence par quart d'heure",()=>{const t=Date.parse(env.RELAIS_QA_FROM);expect(qaSlot(t)).toBe(qaSlot(t+899999));expect(qaSlot(t+900000)).toBe(qaSlot(t)+1);expect(qaConfig(env,t)?.ids).toEqual([id]);});
 it("scénarios distincts à Nantes, sans client réel",()=>{const t=qaSlot(Date.parse(env.RELAIS_QA_FROM));const a=Array.from({length:4},(_,i)=>qaScenario(t+i));expect(new Set(a.map(x=>x.pickup.label)).size).toBe(4);expect(a.every(x=>x.pickup.lat>47&&x.pickup.lat<48&&x.pickup.lon>-2&&x.pickup.lon<-1)).toBe(true);});
});

describe("Préparation admin des exercices GPS",()=>{
 const from=Date.parse(env.RELAIS_QA_FROM),until=Date.parse(env.RELAIS_QA_UNTIL);
 it("distingue la configuration absente, invalide et les horaires",()=>{
  expect(qaReadiness({},from).status).toBe("missing");
  expect(qaReadiness({...env,RELAIS_QA_DRIVER_IDS:"*"},from).status).toBe("invalid");
  expect(qaReadiness({...env,RELAIS_QA_UNTIL:new Date(from+25*3600000).toISOString()},from).status).toBe("invalid");
  expect(qaReadiness({...env,RELAIS_QA_DISPATCH_SECRET:"short"},from).status).toBe("invalid");
  expect(qaReadiness(env,from-1).status).toBe("scheduled");
  expect(qaReadiness(env,from).status).toBe("open");
  expect(qaReadiness(env,until-1).status).toBe("open");
  expect(qaReadiness(env,until).status).toBe("closed");
 });
 it("renvoie uniquement les horaires et le nombre dédoublonné sans identifiants ni secret",()=>{
  expect(qaReadiness({...env,RELAIS_QA_DRIVER_IDS:id+","+id},from)).toEqual({status:"open",from,until,driverCount:1});
  expect(qaReadiness({...env,RELAIS_QA_DISPATCH_SECRET:"short"},from)).toEqual({status:"invalid",from:null,until:null,driverCount:0});
 });
 it("ne relâche jamais le verrou runtime",()=>{
  expect(qaConfig(env,from-1)).toBeNull();
  expect(qaConfig(env,until)).toBeNull();
  expect(qaConfig(env,NaN)).toBeNull();
  expect(qaConfig(env,from)).toEqual({from,until,ids:[id],secret:env.RELAIS_QA_DISPATCH_SECRET});
 });
});

const pilot={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_PILOT:"1",RELAIS_PILOT_DB_HOST:"ep-pilot.eu-central-1.aws.neon.tech",RELAIS_PILOT_DB_NAME:"relais_pilote",RELAIS_PILOT_AUTH_URL:"https://ep-pilot.neon.tech/auth",NEON_AUTH_BASE_URL:"https://ep-pilot.neon.tech/auth",DATABASE_URL:"postgresql://test:fixture@ep-pilot-pooler.eu-central-1.aws.neon.tech/relais_pilote",NEON_AUTH_COOKIE_SECRET:"x".repeat(40)};

describe("Isolation stricte des exercices GPS",()=>{
 const now=Date.parse(env.RELAIS_QA_FROM);
 it("accepte uniquement le pilote conforme avec une fenêtre valide",()=>{
  expect(qaConfig({...pilot,...env},now)?.ids).toEqual([id]);
 });
 it.each([
  {}, {...pilot,VERCEL_ENV:"production"}, {...pilot,VERCEL_GIT_COMMIT_REF:"main"},
  {...pilot,VERCEL_GIT_COMMIT_REF:"qa/other"}, {...pilot,RELAIS_PILOT:"0"},
  {...pilot,RELAIS_PILOT_DB_NAME:"relais",DATABASE_URL:"postgresql://test:fixture@ep-pilot.neon.tech/relais"},
  {...pilot,DATABASE_URL:"postgresql://test:fixture@ep-other.neon.tech/relais_pilote"},
  {...pilot,NEON_AUTH_BASE_URL:"https://ep-other.neon.tech/auth"},
  {...pilot,BREVO_API_KEY:"fixture-not-a-real-key"}
 ])("refuse les configurations hors pilote ou incohérentes, avec des paramètres d'exercice valides",configuration=>{
  expect(qaConfig({...configuration,...env},now)).toBeNull();
  expect(qaReadiness({...configuration,...env},now)).toEqual({status:"invalid",from:null,until:null,driverCount:0});
 });
});
