# Abonnement à l'agenda (lien iCal) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un lien privé que le chauffeur ajoute une fois à Google Agenda ou au calendrier de son téléphone ; ses courses y apparaissent et se mettent à jour seules.

**Architecture:** Migration 0010 : table `app.calendar_feeds` (un lien par chauffeur, seule l'empreinte SHA-256 du jeton est gardée), fonctions SECURITY DEFINER pour créer, révoquer, lire l'état (chauffeur) et lire les courses d'un jeton (serveur seulement). Route publique `/api/agenda/<jeton>` (« api » est déjà un lien réservé) qui renvoie un fichier iCalendar construit par une fonction pure.

**Tech Stack:** PostgreSQL (pgcrypto `public.digest`, `public.gen_random_bytes`), Next.js route handler, Vitest.

**Spec:** demande de Mehdi du 17/12 (« Ok » à la proposition d'un lien d'abonnement). Décisions prises pour lui : le lien n'est affiché qu'une fois (on ne garde que son empreinte) et « Nouveau lien » désactive l'ancien ; fenêtre de 30 jours passés à 365 jours à venir ; pas de téléphone ni de prix dans le calendrier (il est copié chez Google ou Apple) ; nom du client seulement pour le détenteur ; une course confiée à un collègue apparaît « Confiée » sans bloquer le créneau.

## Global Constraints

- Jamais de jeton en clair dans la base ni dans les journaux ; jeton de 256 bits.
- Minimisation : ni téléphone, ni e-mail, ni prix, ni notes dans le flux.
- Fonctions SECURITY DEFINER : `REVOKE ALL … FROM PUBLIC`.
- Migration appliquée sur la branche `dev` seulement.

## Review Focus

- Jeton inconnu, mal formé ou révoqué → 404, même réponse dans tous les cas.
- Texte avec `,` `;` `\` ou saut de ligne → échappé (RFC 5545) ; lignes de plus de 75 octets pliées sans couper un caractère accentué.
- Course annulée → absente du flux (le calendrier la retire au prochain rafraîchissement).
- Durée inconnue → 45 min.
- Collègue : la course n'apparaît qu'après acceptation, sans le nom du client du détenteur.

---

### Task 1: Migration 0010 et test SQL

**Files:**
- Create: `packages/db/migrations/0010_agenda_abonnement.sql`, `packages/db/tests/0010_agenda_abonnement.sql`

**Interfaces:**
- `app.create_calendar_feed() RETURNS text` (jeton base64url de 43 caractères)
- `app.revoke_calendar_feed() RETURNS void`
- `app.calendar_feed_state() RETURNS TABLE (created_at timestamptz, last_read_at timestamptz)`
- `app.calendar_feed_rides(p_token text) RETURNS TABLE (id uuid, reference text, pickup_at timestamptz, duration_s int, pickup_address text, dropoff_address text, status app.booking_status, client_name text, driven_by_me boolean)`

- [ ] Test : jeton de 43 caractères, empreinte seule stockée ; nouveau lien → l'ancien ne rend plus rien ; révocation ; lecture : détenues et roulées, sans annulées ni courses d'autres, nom du client masqué pour le collègue, `driven_by_me` ; app_user ne lit pas la table ni `calendar_feed_rides`.
- [ ] Le voir échouer (fonctions absentes), appliquer la migration dans la même transaction de test, le voir passer, appliquer sur dev. Commit.

### Task 2: Fichier iCalendar et route

**Files:**
- Create: `apps/web/src/lib/calendar/ics.ts`, `ics.test.ts`, `apps/web/src/lib/calendar/feed.ts`, `feed.test.ts`, `apps/web/src/app/api/agenda/[token]/route.ts`, `route.test.ts`

**Interfaces:**
- `buildIcs(rides: FeedRide[], opts: { now: Date; siteUrl: string | null }): string`
- `getFeedRides(token: string): Promise<FeedRide[] | null>` (null si jeton mal formé ou inconnu)
- `createFeed(driverId): Promise<string>`, `revokeFeed(driverId)`, `getFeedState(driverId)`

- [ ] Tests ICS : en-tête (VERSION, PRODID, nom, REFRESH-INTERVAL), UID stable, DTSTART/DTEND en UTC, 45 min par défaut, TENTATIVE pour demande/devis, « Confiée » + TRANSPARENT, échappement, pliage UTF-8, CRLF.
- [ ] Tests route : jeton mal formé → 404 sans requête ; inconnu → 404 ; connu → `text/calendar`, `no-store`.
- [ ] Échec, implémentation, succès. Commit.

### Task 3: Réglage dans « Mon agenda »

**Files:**
- Create: `apps/web/src/app/espace/agenda/feed-panel.tsx`, `apps/web/src/app/espace/agenda/actions.ts`
- Modify: `apps/web/src/app/espace/agenda/page.tsx`, `README.md`, `packages/db/README.md`

- [ ] Bloc « Synchroniser avec ton calendrier » : créer le lien (affiché une fois, bouton Copier, liens d'aide Google et iPhone), nouveau lien, désactiver ; dernière lecture par le calendrier.
- [ ] Suite, typecheck, lint, build ; commit et push.
