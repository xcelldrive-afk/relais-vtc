# Annuaire public des chauffeurs et référencement — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Des pages publiques indexables « Chauffeurs VTC » (toutes les villes) et « Chauffeurs VTC à <ville> » qui mènent aux pages de réservation des chauffeurs vérifiés ; un plan du site (sitemap.xml) et un robots.txt ; le chauffeur peut ne pas figurer dans l'annuaire.

**Architecture:** Migration 0013 : `drivers.listed` (oui par défaut, modifiable par le chauffeur), `app.public_directory()` (serveur seulement : vérifiés, listés, avec grille de prix et ville) ; le lien public ne se modifie plus directement par le chauffeur (seulement par XCELL, avec redirection). Web : `lib/directory.ts` (regroupement par ville, `citySlug`), pages `/chauffeurs` et `/chauffeurs/[ville]` (données structurées ItemList de TaxiService, sans note ni avis), `app/sitemap.ts`, `app/robots.ts`, case « Apparaître dans l'annuaire » dans « Mon profil ».

**Spec:** compétence vtc-seo-geo-france (« annuaire des chauffeurs, pages villes, données structurées ») ; règle CLAUDE.md « Jamais de faux avis, faux prix ou fausses disponibilités ». Décisions : aucune note ni avis affichés ; prix affiché = minimum de course réel de la grille du chauffeur (« à partir de ») ; pas de téléphone ni d'adresse dans l'annuaire ; ville vide → absent de l'annuaire.

## Review Focus
- Ville avec accents, tirets ou casse différente (« Saint-Herblain », « saint herblain ») → même page.
- Ville inconnue → 404 (pas de page vide indexée).
- Chauffeur suspendu, non vérifié, sans grille ou qui a décoché l'annuaire → absent partout (annuaire, ville, sitemap).
- robots.txt : `/espace`, `/admin`, `/api`, `/devis` interdits ; sitemap déclaré.

---

### Task 1: Migration 0013 et test SQL
**Files:** Create `packages/db/migrations/0013_annuaire.sql`, `packages/db/tests/0013_annuaire.sql`
- [ ] Rouge, vert (annulé), application sur dev ; commit.

### Task 2: Annuaire, plan du site, robots, réglage du profil
**Files:** Create `apps/web/src/lib/directory.ts` (+ test), `apps/web/src/app/chauffeurs/page.tsx`, `apps/web/src/app/chauffeurs/[ville]/page.tsx`, `apps/web/src/app/sitemap.ts`, `apps/web/src/app/robots.ts` ; Modify `apps/web/src/lib/drivers/profile.ts` (+ test), `apps/web/src/app/espace/profil/*`, `apps/web/src/app/layout.tsx` (lien « Trouver un chauffeur »), docs.
**Interfaces:** `citySlug(city): string`, `groupByCity(rows)`, `getDirectory(): Promise<DirectoryEntry[]>`, `getCity(slug)`.
- [ ] Tests, rouge, vert ; pages ; suite, build ; commit et push.
