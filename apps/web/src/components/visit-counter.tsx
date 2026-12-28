"use client";

import { useEffect, useState } from "react";
import { currentVisit, rememberVisit } from "@/lib/visit-memory";
import { visitPage, visitSource } from "@/lib/visit-source";

const PRIVATE = new Set(["espace", "admin", "api", "connexion", "inscription", "bienvenue", "passager", "entreprises", "suivi", "partenaire", "document", "devis", "simulateur", "cgu", "cgv", "confidentialite", "mentions-legales"]);
type Nav = Navigator & { globalPrivacyControl?: boolean };

/** Compte une arrivée, une seule fois par ouverture du site. Respecte « ne pas me suivre ». Aucun cookie, aucun identifiant. */
export function VisitCounter() {
  useEffect(() => {
    if ((navigator as Nav).globalPrivacyControl || navigator.doNotTrack === "1" || navigator.webdriver || currentVisit()) return;
    const source = visitSource(document.referrer, location.hostname, new URLSearchParams(location.search).get("utm_source")), page = visitPage(location.pathname, PRIVATE);
    if (!source || !page) return;
    rememberVisit({ source, page });
    navigator.sendBeacon?.("/api/mesure", new Blob([JSON.stringify({ source, page })], { type: "application/json" }));
  }, []);
  return null;
}

/** Dans le formulaire de demande : la famille de source et la page d'arrivée, rien de plus. */
export function VisitFields() {
  const [v, setV] = useState<ReturnType<typeof currentVisit>>(null);
  useEffect(() => setV(currentVisit()), []);
  return v ? <><input type="hidden" name="visitSource" value={v.source} /><input type="hidden" name="visitPage" value={v.page} /></> : null;
}
