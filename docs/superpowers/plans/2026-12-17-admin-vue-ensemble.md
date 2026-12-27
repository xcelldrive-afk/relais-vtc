# Administration : vue d'ensemble et lien public des chauffeurs — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** XCELL voit l'activité du réseau d'un coup d'œil (chauffeurs, courses, partages, demandes en ligne, partenaires, frais de plateforme en mode test) et peut changer le lien public d'un chauffeur sans casser les liens déjà envoyés (redirection de l'ancien).

**Architecture:** Migration 0012 : `app.admin_overview(date)` (SECURITY DEFINER, admin seulement), `app.driver_slug_history` + `app.admin_set_driver_slug` + `app.public_slug_redirect`, `admin_list_drivers` renvoie aussi le lien ; valeur de notification `account_update`. Web : `/admin` (vue d'ensemble par mois), formulaire « Lien public » sur chaque fiche de `/admin/chauffeurs`, redirection 308 sur la page publique.

**Spec:** demande « Continue » du 17/12 ; point resté ouvert (« le lien public ne se change que par XCELL, sans écran »). Décisions : un ancien lien reste réservé à son chauffeur (personne d'autre ne peut le prendre) ; le chauffeur est prévenu ; frais de plateforme = 5 % après frais Stripe sur les courses partagées terminées (`compute_split`), affichés « mode test ».

## Review Focus
- Compte non administrateur → refus par la base (42501), page 404.
- Lien réservé, mal formé, déjà pris, ou ancien lien d'un autre chauffeur → message clair, rien ne change.
- Ancien lien → redirection vers le nouveau ; lien d'un chauffeur non vérifié → pas de redirection.
- Mois sans activité → zéros, pas d'erreur.

---

### Task 1: Migration 0012 et test SQL
**Files:** Create `packages/db/migrations/0012_admin_vue_ensemble.sql`, `packages/db/tests/0012_admin_vue_ensemble.sql`
- [ ] Rouge, vert (transaction annulée), application sur dev ; commit.

### Task 2: Vue d'ensemble et lien public (web)
**Files:** Modify `apps/web/src/lib/admin.ts` (+ test), `apps/web/src/lib/public-booking.ts` (+ test), `apps/web/src/app/[slug]/page.tsx`, `apps/web/src/app/admin/chauffeurs/{page.tsx,actions.ts}`, `apps/web/src/app/admin/layout.tsx` ; Create `apps/web/src/app/admin/page.tsx` ; docs.
**Interfaces:** `getAdminOverview(adminId, month)`, `setDriverSlug(adminId, driverId, slug)` (lève `SlugChangeError(reason: "invalid" | "reserved" | "taken" | "not_found")`), `getSlugRedirect(slug)`.
- [ ] Tests, rouge, vert ; pages ; suite, build ; commit et push.
