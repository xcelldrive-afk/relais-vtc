import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPilotWeb } from "./check-pilot-web.mjs";

const origin = "http://127.0.0.1:39741";
const privatePaths = new Set(["/espace", "/espace/menu", "/espace/en-regle", "/admin/factures", "/espace/courses/11111111-1111-4111-8111-111111111111/bon", "/espace/recherche", "/espace/profil", "/espace/clients/nouveau", "/espace/clients", "/espace/chiffres", "/espace/chiffres/export", "/espace/chiffres/depenses", "/espace/courses/devis", "/passager", "/passager/adresses", "/passager/courses", "/passager/courses/reprendre?reference=RV-2612-000042", "/passager/courses/repeter?reference=RV-2612-000042", "/passager/courses/comparaison?reference=RV-2612-000042", "/passager/courses/gestion?reference=RV-2612-000042", "/passager/courses/recapitulatif?reference=RV-2612-000042&page=1", "/espace/carte", "/espace/propositions", "/espace/propositions/partages", "/espace/propositions/comparaison", "/espace/courses?reference=RV-2612-000042", "/espace/profil/zones", "/espace/profil/fiche", "/espace/profil/pret", "/espace/profil/vehicules", "/espace/profil/vehicules/echeances", "/espace/profil/flotte", "/espace/profil/flotte/suivi", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/vehicules", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/tableau", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/affectations", "/espace/profil/vehicules/11111111-1111-4111-8111-111111111111/entretien", "/espace/profil/vehicules/11111111-1111-4111-8111-111111111111/pieces", "/admin/chauffeurs/11111111-1111-4111-8111-111111111111/vehicules", "/espace/agenda/disponibilites", "/entreprises", "/entreprises/11111111-1111-4111-8111-111111111111/centres-de-couts", "/entreprises/11111111-1111-4111-8111-111111111111/brouillons", "/admin", "/admin/menu", "/admin/pilote", "/admin/assistance/suivi", "/admin/paiements", "/admin/reservations?reference=RV-2612-000042", "/admin/entreprises", "/admin/demandes-entreprises", "/admin/dispatch", "/admin/dispatch/suivi", "/admin/dispatch/vigilance", "/admin/dispatch/agenda?course=RV-2710-100001", "/admin/assistance", "/admin/avis", "/admin/presentations", "/admin/invitations", "/admin/acquisition", "/admin/problemes", "/admin/chauffeurs", "/admin/dispatch/agenda", "/admin/reservations", "/admin/retours", "/bienvenue", "/espace/agenda", "/espace/avis", "/espace/courses", "/espace/courses/11111111-1111-4111-8111-111111111111", "/espace/courses/nouvelle", "/espace/courses/plateforme", "/espace/documents", "/espace/documents/reglements", "/espace/facturation", "/espace/messages", "/espace/notifications", "/espace/partenaires", "/espace/pieces", "/espace/prospects", "/espace/publications", "/espace/tarifs"]);
const titles = new Map([
  ["/", "VTC et chauffeur privé en France"],
  ["/inscription", "Créer mon compte chauffeur"],
  ["/connexion", "Connexion"],
  ["/connexion?espace=passager", "Connexion"],
  ["/inscription?espace=passager", "Créer mon compte passager"],
  ["/invitation", "Votre invitation Relais VTC"],
  ["/installer-passager", "Installer Relais VTC"],
  ["/connexion/telephone", "Connexion par téléphone"],
  ["/connexion/email", "Connexion sans mot de passe"],
  ["/connexion/email?espace=passager", "Connexion sans mot de passe"],
  ["/connexion?verification=ok", "Connexion"],
  ["/inscription/code?email=recette%40example.test&envoi=reprendre", "Confirme ton e-mail"],
  ["/chauffeur", "Chauffeur VTC"],
  ["/simulateur", "Simulateur de prix"],
  ["/recette/merci?ref=RV-2612-000042", "Suivi de votre demande"],
]);
const fixture = (override = () => undefined) => async (request, init) => {
  const url = new URL(request);
  assert.equal(url.origin, origin);
  assert.equal(init.redirect, "manual");
  assert.equal(init.method, "GET");
  const path = url.pathname;
  const response = override(path, url);
  if (response) return response;
  if (privatePaths.has(path + url.search)) return new Response(null, { status: 307, headers: { location: "http://localhost:39741/connexion" + (path.startsWith("/passager") ? "?espace=passager" : "") } });
  if (path === "/manifest-passager.webmanifest") return Response.json({id:"/passager",start_url:"/passager",scope:"/",display:"standalone"},{headers:{"content-type":"application/manifest+json"}});
  const key = path + url.search;
  assert(titles.has(key));
  const notice = path === "/connexion/email" ? "Recevoir un code" : path === "/invitation" ? "Ouverture de votre inscription sécurisée" : path === "/installer-passager" ? "Installation facultative" : path === "/recette/merci" ? "Impossible de vérifier cette demande" : url.searchParams.get("verification") === "ok" ? "E-mail confirmé." : url.searchParams.get("envoi") === "reprendre" ? "Le compte existe, mais l’adresse reste à confirmer." : "";
  const manifest = ["/invitation","/installer-passager","/inscription?espace=passager"].includes(key) ? `<link rel="manifest" href="/manifest-passager.webmanifest">` : "";
  return new Response(`${manifest}<meta name="robots" content="noindex, nofollow"><title>${titles.get(key)}</title><div>Pilote chauffeurs</div><p>${notice}</p>`, { headers: { "content-type": "text/html" } });
};

test("contrôle toutes les pages et les routes privées sur loopback", async () => {
  const visited = await checkPilotWeb(origin, fixture());
  assert.deepEqual(new Set(visited), new Set([...titles.keys(), ...privatePaths, "/manifest-passager.webmanifest"]));
});

test("n'autorise pas une page ou une redirection externe", async () => {
  await assert.rejects(checkPilotWeb("https://example.com", fixture()), /locale/i);
  await assert.rejects(checkPilotWeb(origin, fixture((path) => path === "/admin" ? new Response("", { status: 302, headers: { location: "https://example.com/connexion" } }) : undefined)), /admin/);
});

test("échoue si un écran privé s'affiche sans session", async () => {
  await assert.rejects(checkPilotWeb(origin, fixture((path) => path === "/espace" ? new Response("interne") : undefined)), /espace/);
});

test("échoue si la page passager n'est plus celle du pilote non indexable", async () => {
  await assert.rejects(checkPilotWeb(origin, fixture((path) => path === "/simulateur" ? new Response("<title>Simulateur de prix</title><p>Pilote chauffeurs</p>", { headers: { "content-type": "text/html" } }) : undefined)), /noindex/);
  await assert.rejects(checkPilotWeb(origin, fixture((path) => path === "/" ? new Response('<meta name="robots" content="noindex"><title>VTC et chauffeur privé en France</title>', { headers: { "content-type": "text/html" } }) : undefined)), /pilote/i);
});


test("échoue si la confirmation du code n’explique pas comment reprendre la connexion", async () => {
  await assert.rejects(checkPilotWeb(origin, fixture((path, url) =>
    path === "/connexion" && url.searchParams.get("verification") === "ok"
      ? new Response('<meta name="robots" content="noindex"><title>Connexion</title><p>Pilote chauffeurs</p>', { headers: { "content-type": "text/html" } })
      : undefined)), /message de reprise absent/);
});

test("les pages passager ne redirigent pas vers la connexion chauffeur", async () => {
  await assert.rejects(checkPilotWeb(origin, fixture((path) => path === "/passager" ? new Response("", {status:307,headers:{location:"http://localhost:39741/connexion"}}) : undefined)), /passager/);
});

test("refuse le manifeste chauffeur pour une invitation passager",async()=>{
 await assert.rejects(checkPilotWeb(origin,fixture((path)=>path==="/manifest-passager.webmanifest"?Response.json({id:"/espace",start_url:"/espace",scope:"/",display:"standalone"},{headers:{"content-type":"application/manifest+json"}}):undefined)),/point de départ incorrect/);
});


test("les nouveaux raccourcis ne révèlent aucune page sans connexion", async () => {
  for (const route of ["/espace/courses/nouvelle", "/espace/agenda", "/espace/messages", "/espace/prospects", "/admin/assistance", "/admin/retours"]) {
    await assert.rejects(checkPilotWeb(origin, fixture(path => path === route ? new Response("interne") : undefined)), new RegExp(route));
  }
});
