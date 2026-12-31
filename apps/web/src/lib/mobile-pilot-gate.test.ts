import { expect, it } from "vitest";
import { mobilePilotGate, mobilePilotNeedsAccount, protectedRelaisPath, RESERVED_MOBILE_PILOT_HOST } from "./mobile-pilot-gate";

const host = "mobile-pilote.example.test";
const origin = `https://${host}`;
const env = { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "release/pilote-chauffeurs-v1", RELAIS_MOBILE_PILOT_HOST: host, RELAIS_MOBILE_PILOT_GATE_CODE: "exemple-fictif-4r9Vk2Nav7Bm8QwxH1Yz", RELAIS_MOBILE_PILOT_COOKIE_SECRET: "fictif-signature-longue-2zw6tg8y3m4p5k1v" };
const now = 1_800_000_000_000;
const access = "/mobile-pilote/acces";
const get = (path: string, cookie = "", base = origin) => new Request(base + path, { headers: { cookie, host: new URL(base).host } });
const post = (code: string, base = origin) => { const body = new URLSearchParams({code}).toString(); return new Request(base + access, {method:"POST",body, headers:{"content-type":"application/x-www-form-urlencoded", "content-length":String(body.length),origin:base,host:new URL(base).host}}); };

it("exige un code pour l’hôte mobile, sur les pages et les API", async () => {
  expect((await mobilePilotGate(get("/espace"),env,now))?.headers.get("location")).toBe(origin+access);
  expect((await mobilePilotGate(get("/api/position"),env,now))?.status).toBe(401);
  expect((await mobilePilotGate(get("/admin"),env,now))?.status).toBe(303);
  expect((await mobilePilotGate(get("/connexion"),{...env,RELAIS_MOBILE_PILOT_GATE_CODE:""},now))?.status).toBe(503);
  expect((await mobilePilotGate(get("/connexion"),{...env,VERCEL_ENV:"production"},now))?.status).toBe(503);
});
it("un code invalide ne crée pas de session, même avec une URL de retour", async()=>{
  const r = await mobilePilotGate(post("invalid"),env,now);
  expect(r?.status).toBe(401); expect(r?.headers.get("set-cookie")).toBeNull();
  const other = await mobilePilotGate(new Request(origin+access,{method:"POST",body:"code="+env.RELAIS_MOBILE_PILOT_GATE_CODE,headers:{host,origin:"https://other.example.test","content-type":"application/x-www-form-urlencoded","content-length":"44"}}),env,now);
  expect(other?.status).toBe(403);
});
it("le cookie signé est privé, expire et ne peut pas être modifié", async()=>{
  const r=await mobilePilotGate(post(env.RELAIS_MOBILE_PILOT_GATE_CODE),env,now);
  expect(r?.status).toBe(303);expect(r?.headers.get("location")).toBe(origin+"/connexion");
  const cookie=r?.headers.get("set-cookie")??""; expect(cookie).toContain("HttpOnly");expect(cookie).toContain("Secure");expect(cookie).toContain("SameSite=Lax");expect(cookie).not.toContain("Domain=");expect(cookie).not.toContain(env.RELAIS_MOBILE_PILOT_GATE_CODE);
  const value=cookie.split(";")[0]!;expect(await mobilePilotGate(get("/espace",value),env,now+1000)).toBeNull();
  expect((await mobilePilotGate(get("/admin",value),env,now+1000))?.status).toBe(403);
  expect((await mobilePilotGate(get("/espace",value+"; "+value),env,now+1000))?.status).toBe(303);
  expect((await mobilePilotGate(get("/espace",value+"x"),env,now+1000))?.status).toBe(303);
  expect((await mobilePilotGate(get("/espace",value),env,now+7*86400000))?.status).toBe(303);
  expect((await mobilePilotGate(get("/espace",value),{...env,RELAIS_MOBILE_PILOT_COOKIE_SECRET:"autre-cle-fictive-tres-longue-1234567890"},now+1000))?.status).toBe(303);
});
it("l’hôte web existant et les anciens chemins d’authentification restent inchangés",async()=>{
  expect(await mobilePilotGate(get("/espace","","https://web-pilote.example.test"),env,now)).toBeNull();
  for(const p of ["/espace","/espace/courses","/bienvenue","/admin/paiements","/entreprises/test","/passager"])expect(protectedRelaisPath(p)).toBe(true);
  for(const p of ["/","/connexion","/espace-public","/api/position","/_next/static/foo"])expect(protectedRelaisPath(p)).toBe(false);
});

it("désaccord d’hôte : refus plutôt que fuite ; pas de secret dans les en-têtes ou le formulaire",async()=>{
  const spoof=new Request(origin+"/espace",{headers:{host:"web-pilote.example.test"}});
  expect((await mobilePilotGate(spoof,env,now))?.status).toBe(503);
  const page=await mobilePilotGate(get(access),env,now);
  expect(page?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(page?.headers.get("cache-control")).toContain("no-store");
  const html=await page!.text();expect(html).not.toContain(env.RELAIS_MOBILE_PILOT_GATE_CODE);expect(html).not.toContain(env.RELAIS_MOBILE_PILOT_COOKIE_SECRET);
});

it("l’API native ne franchit la barrière que sur la route et les méthodes prévues, après activation",async()=>{
  const armed={...env,RELAIS_MOBILE_PILOT_NATIVE_GPS:"1"};
  const request=(path:string,method:string,authorization="Bearer abc.def")=>new Request(origin+path,{method,headers:{host,authorization}});
  expect(await mobilePilotGate(request("/api/position","POST"),armed,now)).toBeNull();
  expect(await mobilePilotGate(request("/api/position","DELETE"),armed,now)).toBeNull();
  for(const [path,method,auth] of [["/api/position","GET","Bearer abc.def"],["/api/position?location=x","POST","Bearer abc.def"],["/api/auth","POST","Bearer abc.def"],["/api/position","POST","Bearer invalid"]]) expect((await mobilePilotGate(request(path!,method!,auth),armed,now))?.status).toBe(401);
  expect((await mobilePilotGate(request("/api/position","POST"),env,now))?.status).toBe(401);
  expect((await mobilePilotGate(request("/api/position","POST"),{...armed,VERCEL_ENV:"production"},now))?.status).toBe(503);
});
it("l’hôte prévu pour l’APK est fermé si la configuration manque",async()=>{
  const base="https://relais-vtc-mobile-pilote-goloire-cab.vercel.app";
  expect((await mobilePilotGate(get("/espace","",base),{},now))?.status).toBe(503);
});

it("émet des URL absolues compatibles Edge, sans retour arbitraire",async()=>{const r=await mobilePilotGate(get("/espace?next=https://evil.example.test"),env,now);expect(new URL(r!.headers.get("location")!).origin).toBe(origin);expect(new URL(r!.headers.get("location")!).pathname).toBe(access);const ok=await mobilePilotGate(post(env.RELAIS_MOBILE_PILOT_GATE_CODE),env,now);expect(new URL(ok!.headers.get("location")!).href).toBe(origin+"/connexion");});

it("le formulaire HTML conserve Origin en même origine sans divulguer le référent à un autre site",async()=>{
  for(const page of [await mobilePilotGate(get(access),env,now),await mobilePilotGate(post("invalid"),env,now)]) {
    expect(page?.headers.get("referrer-policy")).toBe("same-origin");
    expect(page?.headers.get("content-security-policy")).toContain("form-action 'self'");
  }
  expect((await mobilePilotGate(get("/espace"),env,now))?.headers.get("referrer-policy")).toBe("no-referrer");
  for(const untrusted of ["null","https://evil.example.test",""]) {
    const req=new Request(origin+access,{method:"POST",body:new URLSearchParams({code:env.RELAIS_MOBILE_PILOT_GATE_CODE}),headers:{host,origin:untrusted,"content-type":"application/x-www-form-urlencoded"}});
    const result=await mobilePilotGate(req,env,now);
    expect(result?.status).toBe(403);
    expect(result?.headers.get("set-cookie")).toBeNull();
  }
  expect((await mobilePilotGate(post(env.RELAIS_MOBILE_PILOT_GATE_CODE),env,now))?.status).toBe(303);
});

it("le pilote Android autorisé passe directement à la connexion compte seul",async()=>{
  const base="https://"+RESERVED_MOBILE_PILOT_HOST;
  const account={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_MOBILE_PILOT_HOST:RESERVED_MOBILE_PILOT_HOST,RELAIS_MOBILE_PILOT_ACCOUNT_ONLY:"1",RELAIS_MOBILE_PILOT_NATIVE_GPS:"1"};
  const request=(path:string,method="GET",authorization="")=>new Request(base+path,{method,headers:{host:RESERVED_MOBILE_PILOT_HOST,authorization}});
  const oldGate=await mobilePilotGate(request(access),account,now);
  expect(oldGate?.headers.get("location")).toBe(base+"/connexion");
  expect(oldGate?.headers.get("set-cookie")).toBeNull();
  expect(await mobilePilotGate(request("/connexion"),account,now)).toBeNull();
  for(const path of ["/admin","/admin/paiements"]){expect(await mobilePilotGate(request(path),account,now)).toBeNull();expect(mobilePilotNeedsAccount(request(path),account)).toBe(true);}
  for(const path of ["/entreprises","/api/admin/paiements","/api/entreprises/x","/api/auth/admin/list-users","/api/auth/sign-up/email"])expect((await mobilePilotGate(request(path),account,now))?.status).toBe(403);
  for(const path of ["/connexion","/connexion/email","/connexion/telephone","/inscription","/inscription/code","/_next/static/chunk.js","/api/auth/get-session"])expect(mobilePilotNeedsAccount(request(path),account)).toBe(false);
  for(const path of ["/espace","/passager","/bienvenue","/api/position","/api/bookings","/api/auth/admin/list-users","/connexion/private"])expect(mobilePilotNeedsAccount(request(path),account)).toBe(true);
  expect(mobilePilotNeedsAccount(request("/api/position","POST","Bearer abc.def"),account)).toBe(false);
  expect(mobilePilotNeedsAccount(request("/api/position","POST"),account)).toBe(true);
  expect(mobilePilotNeedsAccount(request("/api/position?test=1","POST","Bearer abc.def"),account)).toBe(true);
  expect((await mobilePilotGate(request("/connexion"),{...account,VERCEL_ENV:"production"},now))?.status).toBe(503);
  expect((await mobilePilotGate(request("/connexion"),{...account,RELAIS_MOBILE_PILOT_ACCOUNT_ONLY:"0"},now))?.status).toBe(503);
  expect(await mobilePilotGate(get("/espace","","https://web-pilote.example.test"),account,now)).toBeNull();
});

it("le pilote natif de disponibilité délègue uniquement les écritures à son handler signé",async()=>{
  const base="https://"+RESERVED_MOBILE_PILOT_HOST;
  const account={...env,RELAIS_MOBILE_PILOT_HOST:RESERVED_MOBILE_PILOT_HOST,RELAIS_MOBILE_PILOT_ACCOUNT_ONLY:"1",RELAIS_MOBILE_PILOT_NATIVE_GPS:"1"};
  const request=(path:string,method="POST",authorization="Bearer abc.def")=>new Request(base+path,{method,headers:{host:RESERVED_MOBILE_PILOT_HOST,authorization}});
  for(const method of ["POST","DELETE"])expect(mobilePilotNeedsAccount(request("/api/dispatch/gps/native",method),account)).toBe(false);
  for(const [path,method,auth] of [["/api/dispatch/gps/native","GET","Bearer abc.def"],["/api/dispatch/gps/native?lat=1","POST","Bearer abc.def"],["/api/dispatch/gps/native","POST","Bearer invalid"],["/api/dispatch/gps/native","DELETE",""],["/api/dispatch/gps","POST","Bearer abc.def"],["/api/cron/dispatch-tests","POST","Bearer abc.def"],["/api/dispatch/gps/native/other","POST","Bearer abc.def"]]) expect(mobilePilotNeedsAccount(request(path!,method!,auth),account)).toBe(true);
  expect(mobilePilotNeedsAccount(request("/api/dispatch/gps/native"),{...account,RELAIS_MOBILE_PILOT_NATIVE_GPS:"0"})).toBe(true);
  const cookieMode={...account,RELAIS_MOBILE_PILOT_ACCOUNT_ONLY:"0"};
  expect(await mobilePilotGate(request("/api/dispatch/gps/native","POST"),cookieMode,now)).toBeNull();
  expect((await mobilePilotGate(request("/api/dispatch/gps/native","POST","Bearer invalid"),cookieMode,now))?.status).toBe(401);
  expect((await mobilePilotGate(request("/api/dispatch/gps/native","POST"),{...account,VERCEL_ENV:"production"},now))?.status).toBe(503);
});
