# Pages aéroports et gares — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Des pages indexables « VTC <aéroport ou gare> » rattachées à une ville de l'annuaire, avec les chauffeurs de la ville et un bouton qui ouvre leur page de réservation avec l'aéroport ou la gare déjà rempli en arrivée ou en départ.

**Architecture:** Aucune migration. Liste vérifiée des lieux dans `packages/shared/src/hubs.ts` (nom, type, ville, coordonnées publiques). Route `/chauffeurs/[ville]/[lieu]` (404 si le lieu n'est pas de cette ville ou si la ville n'a pas de chauffeur). La page du chauffeur accepte `?vers=<lieu>` ou `?depuis=<lieu>`. Plan du site complété.

**Spec:** compétence vtc-seo-geo-france (« pages villes, aéroports, gares ») ; « jamais de faux prix ». Décisions : aucune distance, durée ni prix inventés sur ces pages (le prix se calcule sur la page du chauffeur) ; seuls des lieux dont les coordonnées sont connues avec certitude ; une page n'existe que si la ville a au moins un chauffeur listé.

## Review Focus
- `?vers=` inconnu ou mal formé → formulaire vide, aucune erreur.
- Lieu d'une autre ville dans l'URL (`/chauffeurs/nantes/aeroport-lyon-saint-exupery`) → 404.
- Lieu sans chauffeur dans sa ville → absent du plan du site, 404.

---

### Task 1: Lieux et pages
**Files:** Create `packages/shared/src/hubs.ts` (+ test), `apps/web/src/app/chauffeurs/[ville]/[lieu]/page.tsx` ; Modify `packages/shared/src/index.ts`, `apps/web/src/app/[slug]/{page.tsx,request-form.tsx}`, `apps/web/src/app/chauffeurs/[ville]/page.tsx`, `apps/web/src/lib/seo.ts` (+ test), `README.md`.
**Interfaces:** `TRANSPORT_HUBS: Hub[]`, `hubBySlug(slug): Hub | null`, `hubsOfCity(citySlug): Hub[]`, `hubPlace(hub): { label, lat, lon, kind: "poi" }`.
- [ ] Tests, rouge, vert ; pages ; suite, build ; commit et push.
