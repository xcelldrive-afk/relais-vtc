/** Barrière d'accès supplémentaire d'un hôte pilote Android dédié. Aucun secret client/Vercel. */
export const RESERVED_MOBILE_PILOT_HOST = "relais-vtc-mobile-pilote-goloire-cab.vercel.app";
const ACCESS_PATH = "/mobile-pilote/acces";
const COOKIE = "__Host-relais-mobile-pilote";
const LIFE_MS = 7 * 86400_000;
const SAFE = /^[a-zA-Z0-9_-]{32,128}$/;
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const encoder = new TextEncoder();
type Env = Record<string, string | undefined>;

/** Reproduit les anciens matchers d'auth, sans étendre les droits des routes web. */
export const protectedRelaisPath = (path: string): boolean => path === "/bienvenue" || ["/espace", "/admin", "/entreprises", "/passager"].some(prefix => path === prefix || path.startsWith(prefix + "/"));

const headers = () => new Headers({
  "cache-control": "no-store, private, max-age=0", "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "x-content-type-options": "nosniff", "x-frame-options": "DENY",
});
function respond(body: string, status: number, contentType = "text/plain; charset=utf-8") {
  const h = headers(); h.set("content-type", contentType); return new Response(body, { status, headers: h });
}
function redirect(origin: string, location: string, cookie?: string) {
  // Next/Vercel Edge exige une URL absolue ; l'origine est celle déjà validée du seul hôte mobile.
  const h = headers(); h.set("location", new URL(location, origin).href); if (cookie) h.set("set-cookie", cookie);
  return new Response(null, {status:303,headers:h});
}
function form(invalid = false) {
  // Pas d'URL de retour fournie par le client, pas de script ni de chargement externe.
  const response = respond(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Accès pilote · Relais VTC</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f3ef;color:#172c2c;font:16px system-ui}main{box-sizing:border-box;max-width:440px;margin:20px;padding:32px;background:#fff;border:1px solid #dfe4df;border-radius:20px}h1{font-size:28px;line-height:1.15}p{line-height:1.5}label{display:block;font-weight:600}input,button{box-sizing:border-box;width:100%;margin-top:12px;padding:15px;border-radius:10px;font:inherit}input{border:1px solid #637675}button{border:0;background:#0e6b66;color:#fff;font-weight:700}input:focus-visible,button:focus-visible{outline:3px solid #2a8b81;outline-offset:3px}.erreur{color:#8f241e}</style><main><p>RELAIS VTC · PILOTE PRIVÉ</p><h1>Bienvenue dans le pilote mobile.</h1><p>Entre le code d’accès à la version de test. Tu te connecteras ensuite à ton espace chauffeur comme d’habitude.</p>${invalid?'<p class="erreur" role="alert">Code incorrect ou expiré. Vérifie ton invitation.</p>':''}<form method="post" action="${ACCESS_PATH}"><label for="code">Code d’accès</label><input id="code" name="code" type="password" required maxlength="128" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="submit">Continuer</button></form></main></html>`, invalid ? 401 : 200,"text/html; charset=utf-8");
  // Une navigation POST HTML avec no-referrer peut envoyer Origin: null.
  // Autoriser le référent uniquement sur le même hôte garde le contrôle Origin strict
  // et n'envoie aucune référence vers un site extérieur.
  response.headers.set("referrer-policy", "same-origin");
  return response;
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2,"0")).join("");
function unhex(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value)) return null;
  const out = new Uint8Array(32); for (let i=0;i<32;i++) out[i]=parseInt(value.slice(2*i,2*i+2),16); return out;
}
const keyFor = (secret: string) => crypto.subtle.importKey("raw", encoder.encode(secret), {name:"HMAC",hash:"SHA-256"}, false,["sign","verify"]);
const sign = (key: CryptoKey, payload: string) => crypto.subtle.sign("HMAC",key,encoder.encode(payload));
const verify = (key: CryptoKey, payload: string, mac: Uint8Array<ArrayBuffer>) => crypto.subtle.verify("HMAC",key,mac,encoder.encode(payload));
function cookieValue(req: Request): string | null {
  const values = (req.headers.get("cookie") ?? "").split(";").map(s => s.trim()).filter(s => s.startsWith(COOKIE+"="));
  return values.length === 1 ? values[0]!.slice(COOKIE.length+1) : null;
}
async function validCookie(req: Request, key: CryptoKey, host: string, now: number): Promise<boolean> {
  const val = cookieValue(req);
  if (!val || val.length>160) return false;
  const match=/^(\d{13})\.([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(val);
  if (!match) return false;
  const until=Number(match[1]), nonce=match[2]!, mac=unhex(match[3]!);
  return !!mac && until>now && until<=now+LIFE_MS && verify(key,`cookie:v1:${host}:${until}.${nonce}`,mac);
}
async function readCode(req: Request): Promise<string | null> {
  if (req.headers.get("content-type")?.split(";")[0]?.trim()!=="application/x-www-form-urlencoded" || !req.body) return null;
  const reader=req.body.getReader(); let total=0; const decoder=new TextDecoder();let text="";
  try { for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>512){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}text+=decoder.decode(); }
  catch { return null; } finally { reader.releaseLock(); }
  const codes=new URLSearchParams(text).getAll("code");return codes.length===1 && SAFE.test(codes[0]!)?codes[0]!:null;
}

/** Hôte dédié seulement : ne jamais modifier l’accès au pilote web ordinaire. */
export const isMobilePilotHost = (req: Request, env: Env): boolean => {
  const host=env.RELAIS_MOBILE_PILOT_HOST?.trim().toLowerCase();
  const candidate=new URL(req.url).host.toLowerCase(), header=req.headers.get("host")?.trim().toLowerCase();
  return candidate===RESERVED_MOBILE_PILOT_HOST || header===RESERVED_MOBILE_PILOT_HOST || (!!host && (candidate===host || header===host));
};

/** Mode compte seul : explicite, réservé à l'hôte Android isolé et à la branche Preview. */
export function mobilePilotAccountOnly(req: Request, env: Env): boolean {
  const url = new URL(req.url);
  return env.RELAIS_MOBILE_PILOT_ACCOUNT_ONLY === "1"
    && env.RELAIS_MOBILE_PILOT_HOST?.trim().toLowerCase() === RESERVED_MOBILE_PILOT_HOST
    && url.protocol === "https:" && url.host.toLowerCase() === RESERVED_MOBILE_PILOT_HOST
    && req.headers.get("host")?.trim().toLowerCase() === RESERVED_MOBILE_PILOT_HOST
    && env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "release/pilote-chauffeurs-v1";
}
const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");
const authPages = new Set(["/connexion", "/connexion/email", "/connexion/telephone", "/inscription", "/inscription/code"]);
const publicFiles = new Set(["/favicon.ico", "/icon.svg", "/icon.png", "/icon-192.png", "/icon-512.png", "/logo.svg", "/logo.png", "/apple-touch-icon.png", "/manifest.webmanifest", "/manifest-passager.webmanifest", "/sw.js"]);
function publicAuthApi(req: Request): boolean {
  const path = new URL(req.url).pathname;
  return (req.method === "GET" || req.method === "HEAD") && ["/api/auth/get-session", "/api/auth/verify-email", "/api/auth/magic-link/verify"].includes(path)
    || req.method === "POST" && ["/api/auth/sign-in/email", "/api/auth/sign-out", "/api/auth/get-session"].includes(path);
}
function nativePositionAllowed(req: Request, env: Env): boolean {
  const url = new URL(req.url), bearer = req.headers.get("authorization") ?? "";
  return env.RELAIS_MOBILE_PILOT_NATIVE_GPS === "1" && (url.pathname === "/api/position" || url.pathname === "/api/dispatch/gps/native") && !url.search
    && (req.method === "POST" || req.method === "DELETE") && bearer.length <= 607 && /^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(bearer);
}
/** Tout ce qui n'est pas nécessaire à l'écran d'auth exige une vraie session.
 * L'exception GPS est toujours vérifiée par son handler signé et révocable. */
export function mobilePilotNeedsAccount(req: Request, env: Env): boolean {
  if (!mobilePilotAccountOnly(req,env)) return false;
  const path=new URL(req.url).pathname, read=req.method==="GET"||req.method==="HEAD";
  return !(authPages.has(path) || publicAuthApi(req) || nativePositionAllowed(req,env)
    || read && (publicFiles.has(path) || path.startsWith("/_next/static/") || path==="/_next/image" || path.startsWith("/icons/")));
}

/** Retourne null pour un hôte web, une session mobile valide, ou le mode compte seul. */
export async function mobilePilotGate(req: Request, env: Env, now=Date.now()): Promise<Response | null> {
  const url = new URL(req.url);
  const host=env.RELAIS_MOBILE_PILOT_HOST?.trim().toLowerCase();
  const requestHost=req.headers.get("host")?.trim().toLowerCase();
  if (!isMobilePilotHost(req,env)) return null;
  if (!host) return respond("Accès mobile pilote indisponible.",503);
  // Échec fermé pour l'hôte dédié, même si les variables sont mal configurées.
  const secret=env.RELAIS_MOBILE_PILOT_COOKIE_SECRET??"", code=env.RELAIS_MOBILE_PILOT_GATE_CODE??"";
  if (!HOST.test(host) || url.protocol!=="https:" || url.host.toLowerCase()!==host || requestHost!==host || env.VERCEL_ENV!=="preview" || env.VERCEL_GIT_COMMIT_REF!=="release/pilote-chauffeurs-v1") return respond("Accès mobile pilote indisponible.",503);
  if (mobilePilotAccountOnly(req,env)) {
    if (url.pathname === ACCESS_PATH) {
      if (!["GET","HEAD","POST"].includes(req.method)) return respond("Méthode non autorisée.",405);
      return redirect(url.origin,"/connexion");
    }
    // /admin passe : session exigée ici (mobilePilotNeedsAccount), puis rôle administrateur vérifié par chaque page et action.
    if (["/entreprises","/api/admin","/api/entreprises"].some(prefix=>under(url.pathname,prefix))) return respond("Utilise le pilote web pour cet espace.",403);
    // Le proxy Auth ne doit pas exposer d'actions administratives ou de création brute.
    if (under(url.pathname,"/api/auth") && !publicAuthApi(req)) return respond('{"ok":false}',403,"application/json; charset=utf-8");
    // Les autres routes passent au contrôle de session dans middleware.ts.
    return null;
  }
  if (!SAFE.test(secret) || !SAFE.test(code) || secret===code) return respond("Accès mobile pilote indisponible.",503);
  try {
    const key=await keyFor(secret);
    const valid=await validCookie(req,key,host,now);
    if (url.pathname===ACCESS_PATH) {
      if (req.method==="GET" || req.method==="HEAD") return valid?redirect(url.origin,"/connexion"):form();
      if (req.method!=="POST") return respond("Méthode non autorisée.",405);
      if (req.headers.get("origin")!==url.origin) return respond("Requête refusée.",403);
      const input=await readCode(req);
      if (!input || !(await verify(key,`access:v1:${host}:${input}`,new Uint8Array(await sign(key,`access:v1:${host}:${code}`))))) return form(true);
      const until=now+LIFE_MS, nonce=crypto.randomUUID();
      const sig=hex(await sign(key,`cookie:v1:${host}:${until}.${nonce}`));
      return redirect(url.origin,"/connexion",`${COOKIE}=${until}.${nonce}.${sig}; Path=/; Max-Age=${LIFE_MS/1000}; HttpOnly; Secure; SameSite=Lax`);
    }
    // Cette exception de la barrière n’est PAS une authentification. Le handler exact
    // vérifie la signature v2 et le consentement révocable en base. Drapeau off tant que 0083 n’est pas appliquée.
    if (nativePositionAllowed(req,env)) return null;
    if (valid) {
      if (["/admin", "/entreprises"].some(prefix=>url.pathname===prefix||url.pathname.startsWith(prefix+"/"))) return respond("Utilise le pilote web pour cet espace.",403);
      return null;
    }
    if (req.method!=="GET" && req.method!=="HEAD" || url.pathname.startsWith("/api/")) return respond('{"ok":false}',401,"application/json; charset=utf-8");
    return redirect(url.origin,ACCESS_PATH);
  } catch { return respond("Accès mobile pilote indisponible.",503); }
}
