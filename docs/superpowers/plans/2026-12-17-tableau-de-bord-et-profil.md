# Tableau de bord et « Mon profil » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** L'accueil de l'espace montre en un coup d'œil la journée, ce qui attend une action, le mois en cours et ce qui manque pour bien démarrer ; le chauffeur modifie lui-même sa fiche (société, ville, téléphone, commission par défaut, fiche Google).

**Architecture:** Aucune migration : lectures sous RLS (`withUser`), colonnes déjà ouvertes en écriture (`drivers` : company_name, city, default_share_commission_bp, gbp_url ; `profiles` : phone, politique `self`).

**Tech Stack:** Next.js 15, zod non requis (validation manuelle comme `billing.ts`), Vitest.

**Spec:** demande de Mehdi du 17/12 (« Continue » : application professionnelle complète, décisions laissées à Claude). Décisions : le lien public (slug) ne se modifie pas ici (un changement casserait les liens déjà partagés) ; la commission par défaut va de 5 à 20 % ; le lien de fiche Google doit être une adresse https d'un domaine Google (g.page, maps.app.goo.gl, google.com, business.google.com).

## Global Constraints

- Tutoiement ; boutons d'au moins 44 px ; fuseau Europe/Paris ; montants en centimes.
- Chiffre d'affaires du mois = factures émises par le chauffeur (TTC), mode test signalé.

## Review Focus

- Chauffeur tout neuf (aucune course, aucune grille, aucune facture) : tableau de bord sans erreur, liste « Pour bien démarrer ».
- Course de 23 h 30 le jour même à Paris : comptée « aujourd'hui ».
- Demandes passées (brouillon dont l'heure est dépassée) : pas « à traiter ».
- Commission saisie « 12,5 » ou « 25 » : arrondie / refusée clairement.
- Lien Google `https://evil.example/?google.com` : refusé.

---

### Task 1: Données du tableau de bord

**Files:** Create `apps/web/src/lib/dashboard.ts`, `dashboard.test.ts`

**Interfaces:** `getDashboard(driverId: string, now?: Date): Promise<Dashboard>` — `{ today: AgendaRide[]; pendingRequests: number; openQuotes: number; month: { rides: number; invoicedCents: number }; setup: { tariff: boolean; billing: boolean; vehicle: boolean; feed: boolean } }`.

- [ ] Tests : une transaction, bornes du jour et du mois au fuseau de Paris, brouillons à venir seulement, conversion des nombres, setup.
- [ ] Échec, implémentation, succès ; commit.

### Task 2: Accueil

**Files:** Modify `apps/web/src/app/espace/page.tsx`

- [ ] Sections : Aujourd'hui (courses ou « Rien de prévu »), À traiter (demandes, devis en attente, courses proposées), Ce mois-ci, Pour bien démarrer (masquée si tout est fait), puis le menu.
- [ ] Typecheck, lint ; commit.

### Task 3: Mon profil

**Files:** Create `apps/web/src/lib/drivers/profile.ts`, `profile.test.ts`, `apps/web/src/app/espace/profil/{page.tsx,profile-form.tsx,actions.ts}` ; Modify `apps/web/src/app/espace/page.tsx`, `README.md`

**Interfaces:** `parseProfile(input) → { companyName, city, phone: string|null, commissionBp: number, gbpUrl: string|null }` (lève `ProfileEditError(field)`), `getProfile(driverId)`, `saveProfile(driverId, input)`.

- [ ] Tests : société 2–80, ville 2–60, téléphone normalisé (+33…), commission « 12,5 » → 1250, hors 5–20 refusée, lien Google (domaines admis, http refusé, domaine piégé refusé), mise à jour des deux tables sous la session.
- [ ] Échec, implémentation, succès ; page ; suite, build ; commit et push.
