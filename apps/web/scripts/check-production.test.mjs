import assert from "node:assert/strict";
import { test } from "node:test";
import { report } from "./check-production.mjs";

const ready = { RELAIS_INVITES: "moi@exemple.test",
  RELAIS_APP_COMPLETE: "1",
  DATABASE_URL: "postgresql://test:test@db.example/relais", NEON_AUTH_BASE_URL: "x", NEON_AUTH_COOKIE_SECRET: "s".repeat(32), NEON_STORAGE_ENDPOINT: "https://storage.example", NEON_STORAGE_REGION: "eu-west-1", NEON_STORAGE_BUCKET: "x", NEON_STORAGE_ACCESS_KEY_ID: "x", NEON_STORAGE_SECRET_ACCESS_KEY: "x",
  NEXT_PUBLIC_SITE_URL: "https://relais.example", BREVO_API_KEY: "x", NOTIFY_FROM_EMAIL: "a@relais.example", RELAIS_VAPID_PUBLIC_KEY: "x", RELAIS_VAPID_PRIVATE_KEY: "x", CRON_SECRET: "c".repeat(16),
  GOOGLE_MAPS_API_KEY: "x", SENTRY_DSN: "x", NEXT_PUBLIC_SENTRY_DSN: "x",
};
const problems = (env) => report(env).flatMap((r) => r.problems);

test("réglages complets : rien à faire", () => assert.deepEqual(problems(ready), []));
test("un environnement vide signale chaque manque", () => assert.equal(report({}).filter((r) => r.problems.length).length, 11));
test("paiement réel, réglage du pilote ou adresse provisoire : refusé", () => {
  for (const [k, v] of [["STRIPE_SECRET_KEY", "x"], ["RELAIS_PILOT", "1"], ["NEXT_PUBLIC_SITE_URL", "https://relais-vtc.vercel.app"]]) assert.deepEqual(problems({ ...ready, [k]: v }), [k]);
});

test("le stockage sans région est incomplet",()=>assert.deepEqual(problems({...ready,NEON_STORAGE_REGION:""}),["NEON_STORAGE_REGION"]));
test("les drapeaux et secrets de recette mobile et GPS sont bannis de la production",()=>{
 for(const key of ["RELAIS_MOBILE_PILOT_NATIVE_GPS","RELAIS_MOBILE_PILOT_HOST","RELAIS_QA_DRIVER_IDS","RELAIS_QA_DISPATCH_SECRET"]){
  const found=problems({...ready,[key]:"fictif"});assert.deepEqual(found,[key]);
 }
});
test("une URL réelle pointant sur la base pilote est refusée",()=>{
 assert.ok(problems({...ready,DATABASE_URL:"postgresql://test:test@pilot.neon.tech/relais_pilote"}).includes("DATABASE_URL"));
 assert.ok(problems({...ready,DATABASE_URL:"postgres://test:test@pilot.neon.tech/relais%5Fpilote"}).includes("DATABASE_URL"));
});

test("la production bloque le stockage pilote et un endpoint non sécurisé",()=>{
 for(const patch of [{NEON_STORAGE_ENDPOINT:"http://storage.example"},{NEON_STORAGE_ENDPOINT:"https://user:pass@storage.example"},{NEON_STORAGE_ENDPOINT:"https://br-green-forest-bh9hcpew.storage.c-1.eu-central-1.aws.neon.tech"},{NEON_STORAGE_BUCKET:"relais-vtc-pilote-prive"}]){
  assert.ok(problems({...ready,...patch}).some(key=>key==="NEON_STORAGE_ENDPOINT"||key==="NEON_STORAGE_BUCKET"));
 }
});
