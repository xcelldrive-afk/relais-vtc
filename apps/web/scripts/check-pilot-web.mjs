const publicPages = [
  ["/", "VTC et chauffeur privé en France"],
  ["/inscription", "Créer mon compte chauffeur"],
  ["/connexion", "Connexion"],
  ["/connexion?espace=passager", "Connexion"],
  ["/inscription?espace=passager", "Créer mon compte passager", null, "/manifest-passager.webmanifest"],
  ["/invitation", "Votre invitation Relais VTC", "Ouverture de votre inscription sécurisée", "/manifest-passager.webmanifest"],
  ["/installer-passager", "Installer Relais VTC", "Installation facultative", "/manifest-passager.webmanifest"],
  ["/connexion/telephone", "Connexion par téléphone"],
  ["/connexion/email", "Connexion sans mot de passe", "Recevoir un code"],
  ["/connexion/email?espace=passager", "Connexion sans mot de passe", "Recevoir un code"],
  ["/connexion?verification=ok", "Connexion", "E-mail confirmé."],
  ["/inscription/code?email=recette%40example.test&envoi=reprendre", "Confirme ton e-mail", "Le compte existe, mais l’adresse reste à confirmer."],
  ["/chauffeur", "Chauffeur VTC"],
  ["/simulateur", "Simulateur de prix"],
  ["/recette/merci?ref=RV-2612-000042", "Suivi de votre demande", "Impossible de vérifier cette demande"],
];

const privatePages = ["/espace", "/espace/menu", "/espace/recherche", "/espace/profil", "/espace/clients/nouveau", "/espace/clients", "/espace/chiffres", "/espace/chiffres/export", "/espace/chiffres/depenses", "/espace/courses/devis", "/passager", "/passager/adresses", "/passager/courses", "/passager/courses/reprendre?reference=RV-2612-000042", "/passager/courses/repeter?reference=RV-2612-000042", "/passager/courses/comparaison?reference=RV-2612-000042", "/passager/courses/gestion?reference=RV-2612-000042", "/passager/courses/recapitulatif?reference=RV-2612-000042&page=1", "/espace/carte", "/espace/propositions", "/espace/propositions/partages", "/espace/propositions/comparaison", "/espace/courses?reference=RV-2612-000042", "/espace/profil/zones", "/espace/profil/fiche", "/espace/profil/pret", "/espace/profil/vehicules", "/espace/profil/vehicules/echeances", "/espace/profil/flotte", "/espace/profil/flotte/suivi", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/vehicules", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/tableau", "/espace/profil/flotte/11111111-1111-4111-8111-111111111111/affectations", "/espace/profil/vehicules/11111111-1111-4111-8111-111111111111/entretien", "/espace/profil/vehicules/11111111-1111-4111-8111-111111111111/pieces", "/admin/chauffeurs/11111111-1111-4111-8111-111111111111/vehicules", "/espace/agenda/disponibilites", "/entreprises", "/entreprises/11111111-1111-4111-8111-111111111111/centres-de-couts", "/entreprises/11111111-1111-4111-8111-111111111111/brouillons", "/admin", "/admin/menu", "/admin/reseau", "/admin/pilote", "/admin/assistance/suivi", "/admin/paiements", "/admin/reservations?reference=RV-2612-000042", "/admin/entreprises", "/admin/demandes-entreprises", "/admin/dispatch", "/admin/dispatch/suivi", "/admin/dispatch/vigilance", "/admin/dispatch/agenda?course=RV-2710-100001", "/admin/assistance", "/admin/avis", "/admin/presentations", "/espace/en-regle", "/admin/factures", "/admin/invitations", "/admin/acquisition", "/admin/problemes", "/admin/chauffeurs", "/admin/dispatch/agenda", "/admin/reservations", "/admin/retours", "/bienvenue", "/espace/agenda", "/espace/avis", "/espace/courses", "/espace/courses/11111111-1111-4111-8111-111111111111", "/espace/courses/11111111-1111-4111-8111-111111111111/bon", "/espace/courses/nouvelle", "/espace/courses/plateforme", "/espace/documents", "/espace/documents/reglements", "/espace/facturation", "/espace/messages", "/espace/notifications", "/espace/partenaires", "/espace/pieces", "/espace/prospects", "/espace/publications", "/espace/tarifs"];

export async function checkPilotWeb(origin, fetcher = fetch) {
  const local = new URL(origin);
  if (local.protocol !== "http:" || local.hostname !== "127.0.0.1" || !local.port || local.username || local.password ||
      local.pathname !== "/" || local.search || local.hash) {
    throw new Error("La recette n’accepte qu’une adresse locale sur 127.0.0.1.");
  }
  const headers = { accept: "text/html" };
  const get = (path) => fetcher(new URL(path, local), { method: "GET", headers, redirect: "manual", signal: AbortSignal.timeout(6000) });
  const checked = [];
  for (const [path, title, notice, manifest] of publicPages) {
    const response = await get(path);
    if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error(`${path} : page HTML attendue (HTTP ${response.status}).`);
    }
    const html = await response.text();
    if (!html.includes(`<title>${title}`)) throw new Error(`${path} : titre inattendu.`);
    if (manifest && !html.includes(`rel="manifest" href="${manifest}"`)) throw new Error(`${path} : manifeste passager absent.`);
    if (notice && !html.includes(notice)) throw new Error(`${path} : message de reprise absent.`);
    if (!html.includes("Pilote chauffeurs")) throw new Error(`${path} : badge pilote absent.`);
    if (!/<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/i.test(html)) throw new Error(`${path} : marqueur noindex absent.`);
    checked.push(path);
  }

  const manifestResponse = await get("/manifest-passager.webmanifest");
  if (manifestResponse.status !== 200 || !manifestResponse.headers.get("content-type")?.startsWith("application/manifest+json")) throw new Error("Manifeste passager non accessible.");
  const manifest = await manifestResponse.json();
  if (manifest.id !== "/passager" || manifest.start_url !== "/passager" || manifest.scope !== "/" || manifest.display !== "standalone") throw new Error("Manifeste passager : point de départ incorrect.");
  checked.push("/manifest-passager.webmanifest");

  for (const path of privatePages) {
    const response = await get(path);
    const location = response.headers.get("location");
    const next = location ? new URL(location, local) : null;
    if (![302, 303, 307, 308].includes(response.status) || !next || next.protocol !== local.protocol ||
        !["127.0.0.1", "localhost"].includes(next.hostname) || next.port !== local.port ||
        next.username || next.password || next.pathname !== "/connexion") {
      throw new Error(`${path} : redirection locale vers la connexion attendue (HTTP ${response.status}).`);
    }
    if (path.startsWith("/passager") && next.searchParams.get("espace") !== "passager") throw new Error(`${path} : accès passager attendu.`);
    await response.body?.cancel();
    checked.push(path);
  }
  // Aucun de ces appels ne doit atteindre la base, modifier une position ni envoyer une notification.
  // Le serveur local n'a ni session ni configuration de campagne GPS.
  const gpsChecks = [
    ["POST", "/api/dispatch/gps", "missing-content-type", 415, {}, undefined],
    ["POST", "/api/dispatch/gps", "foreign-origin", 403, {"content-type": "application/json", origin: "https://recette.example.test"}, "{}"],
    ["POST", "/api/dispatch/gps/native", "invalid-token", 401, {"content-type": "application/json", authorization: "Bearer invalid.invalid"}, "{}"],
    ["DELETE", "/api/dispatch/gps/native", "invalid-token", 401, {authorization: "Bearer invalid.invalid"}, undefined],
    ["POST", "/api/cron/dispatch-tests", "inactive", 503, {}, undefined],
  ];
  for (const [method, path, scenario, expected, extraHeaders, body] of gpsChecks) {
    const label = `${method} ${path} ${scenario}`;
    const result = await fetcher(new URL(path, local), {method, headers: {accept: "application/json", ...extraHeaders}, body, redirect: "manual", signal: AbortSignal.timeout(6000)});
    if (result.status !== expected) throw new Error(`${label} : HTTP ${expected} attendu (reçu ${result.status}).`);
    if (!result.headers.get("cache-control")?.includes("no-store")) throw new Error(`${label} : no-store absent.`);
    if (!result.headers.get("content-type")?.startsWith("application/json")) throw new Error(`${label} : JSON attendu.`);
    const data = await result.json();
    if (data?.ok !== false || (scenario === "inactive" && data.reason !== "inactive")) throw new Error(`${label} : réponse de refus attendue.`);
    checked.push(label);
  }
  return checked;
}
