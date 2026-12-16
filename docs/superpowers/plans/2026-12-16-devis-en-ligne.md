# Devis en ligne : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** depuis une course, le chauffeur envoie un devis par WhatsApp, SMS ou e-mail avec un lien ; le client l'ouvre sans compte et l'accepte ; la course passe « confirmée », le bon de commande et le bon de réservation horodaté sont créés et numérotés, le chauffeur est prévenu.

**Architecture :** migration 0005 : table `app.quotes` (jeton stocké haché en SHA-256, jamais en clair), compteurs de numérotation par émetteur, fonctions `app.create_quote` (détenteur seulement), `app.quote_public` et `app.accept_quote` (appelées par le serveur avec le rôle propriétaire, jamais par un chauffeur ni par le navigateur). Côté appli : choix « confirmer » ou « envoyer un devis » à la création de la course, bloc « Devis » sur la fiche de la course, page publique `/devis/[jeton]` au vouvoiement.

**Tech Stack :** Neon PostgreSQL 17 (pgcrypto), Next.js 15 (App Router, actions serveur), zod 4, Vitest.

**Spec :** plan Relais VTC, section « Gagner du temps sur chaque course (bloc 1) », partie « De la course au paiement » : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7 ; maquette, écran DevisClient : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB ; `CLAUDE.md`.

**Branche :** `bloc1-coller-une-demande`.

**Hors de ce plan :** acompte et empreinte bancaire (Stripe, après la validation juridique : règle 7 de `CLAUDE.md`), conditions d'annulation du chauffeur, PDF des bons (avec la facture Factur-X), envoi du devis par e-mail depuis le serveur.

## Contraintes globales

- Prix du devis = prix figé de la course (`price_versions`) ; aucun recalcul à l'acceptation.
- Jeton : 24 octets aléatoires (`gen_random_bytes`), en base64url (32 caractères) ; seul son SHA-256 est stocké ; un nouveau devis révoque l'ancien lien.
- Validité : 48 h, et jamais au-delà de l'heure de prise en charge.
- Acceptation possible seulement si le devis est ouvert, non expiré, non révoqué, et la course au statut `quoted` ; accepter deux fois renvoie le même résultat (mêmes numéros).
- Numéros par émetteur et par année, sans trou : `BC-2026-00001` (bon de commande), `BR-2026-00001` (bon de réservation).
- Page client : vouvoiement, `noindex`, `referrer: no-referrer` ; elle ne montre ni les notes du chauffeur ni le détail du calcul ; un jeton mal formé ne déclenche aucune requête.
- Migration sur la branche Neon `dev` uniquement.

## Points à surveiller

1. **Double clic sur « Accepter le devis »** : une seule confirmation, les mêmes numéros. Test SQL (Task 1) et test de l'action (Task 4).
2. **Le chauffeur annule ou renvoie un devis après l'envoi** : l'ancien lien affiche « plus valable ». Test SQL (Task 1).
3. **Lien ouvert après l'heure de prise en charge** : refusé. Test SQL (Task 1).
4. **Un autre chauffeur, ou un navigateur, tente d'appeler les fonctions** : refus (`42501`, droits retirés à `app_user`). Test SQL (Task 1).
5. **Jeton fantaisiste dans l'adresse** : 404 sans requête. Test (Task 2).

---

### Task 1: migration 0005 (devis, numérotation, acceptation)

**Fichiers :** créer `packages/db/migrations/0005_devis.sql`, `packages/db/tests/0005_devis.sql` ; modifier `packages/db/README.md`.

**Interfaces :**
- Produit : `app.create_quote(p_booking_id uuid, p_valid_hours int DEFAULT 48) RETURNS TABLE (token text, expires_at timestamptz)` ; `app.quote_public(p_token text) RETURNS TABLE (state text, booking_id uuid, company_name text, driver_phone text, client_name text, pickup_address text, dropoff_address text, pickup_at timestamptz, passengers smallint, luggage smallint, vehicle_category app.vehicle_cat, options jsonb, total_cents bigint, expires_at timestamptz, accepted_at timestamptz, reservation_number text)` avec `state` ∈ `open`, `accepted`, `expired`, `revoked` ; `app.accept_quote(p_token text) RETURNS TABLE (booking_id uuid, order_number text, reservation_number text, accepted_at timestamptz)` ; `app.next_document_number(p_issuer uuid, p_kind app.document_kind) RETURNS text` ; valeur `quote_accepted` de `app.notification_kind`.
- RLS : le détenteur lit les devis de ses courses (`app.quotes`, SELECT) ; aucun accès de `app_user` aux compteurs, ni à `quote_public` / `accept_quote`.

- [ ] **Étape 1 : test SQL qui échoue** (`DO … RAISE EXCEPTION 'TESTS_OK'`) : création par le détenteur → jeton de 32 caractères, course `quoted` ; autre chauffeur → `42501` ; `quote_public` → `open`, total = prix figé ; acceptation → course `confirmed`, `BC-<année>-00001` et `BR-<année>-00001`, notification `quote_accepted` au détenteur ; deuxième acceptation → mêmes numéros ; nouveau devis → l'ancien jeton `revoked` ; devis expiré → refus ; `app_user` ne peut pas exécuter `quote_public`.
- [ ] **Étape 2 :** lancer sur `dev` dans une transaction annulée → ÉCHEC (fonctions absentes).
- [ ] **Étape 3 :** migration ; `ALTER TYPE … ADD VALUE` hors transaction (en tête de fichier).
- [ ] **Étape 4 :** migration + test dans une transaction annulée → `TESTS_OK` ; appliquer la migration seule sur `dev` ; vérifier qu'aucune donnée de test ne reste.
- [ ] **Étape 5 :** `git commit -m "Base : devis en ligne, numérotation des bons"`

### Task 2: bibliothèque serveur et message du devis

**Fichiers :** modifier `packages/shared/src/messages.ts` (+ test) ; créer `apps/web/src/lib/quotes/quotes.ts` (+ test) ; modifier `apps/web/src/lib/bookings/create-booking.ts` (+ test).

**Interfaces :**
- `quoteMessage(lang: MessageLang, ctx: { lastName: string; company: string; pickupAt: Date; url: string }): string` — fr : « Bonjour {nom}, voici votre devis {société} pour la course du {date} à {heure} : {lien} ».
- `QUOTE_TOKEN = /^[A-Za-z0-9_-]{32}$/` ; `class QuoteError(reason: "not_found" | "expired" | "revoked" | "not_quotable")` ; `createQuote(driverId, bookingId): Promise<{ url: string; expiresAt: Date }>` ; `getBookingQuote(driverId, bookingId): Promise<{ expiresAt: Date; acceptedAt: Date | null; revoked: boolean; reservationNumber: string | null; orderNumber: string | null } | null>` ; `getPublicQuote(token): Promise<PublicQuote | null>` ; `acceptQuote(token): Promise<{ bookingId: string; reservationNumber: string; orderNumber: string; acceptedAt: Date }>`.
- `bookingInput` reçoit `mode: "confirm" | "quote"` (défaut `confirm`) ; `quote` → statut `quoted`.

- [ ] **Étape 1 : tests qui échouent** : message fr et en ; jeton mal formé → `null` sans requête ; `createQuote` construit `${NEXT_PUBLIC_SITE_URL}/devis/<jeton>` ; erreur SQL « Devis plus valable » → `QuoteError("expired")` ; `mode: "quote"` → `set_booking_status(…, 'quoted')`.
- [ ] **Étapes 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE (`pnpm test`, `pnpm typecheck`).
- [ ] **Étape 5 :** `git commit -m "Devis : bibliothèque serveur et message"`

### Task 3: côté chauffeur

**Fichiers :** modifier `apps/web/src/app/espace/courses/nouvelle/new-ride-form.tsx`, `apps/web/src/app/espace/courses/[id]/page.tsx` ; créer `apps/web/src/app/espace/courses/[id]/quote.tsx`, `apps/web/src/app/espace/courses/[id]/actions.ts` (+ test) ; `apps/web/src/lib/booking-labels.ts` (« Devis envoyé »).

- Formulaire : choix « Le client a déjà dit oui » / « Envoyer un devis au client » ; bouton « Enregistrer la course » ou « Enregistrer et préparer le devis ».
- Fiche (détenteur, course `quoted`) : bouton « Créer le lien du devis » (`createQuoteAction`), puis aperçu du message et boutons « Ouvrir dans WhatsApp », « Envoyer par SMS », « Envoyer par e-mail » (mailto), « Copier le lien » ; « Valable jusqu'au … ». Course confirmée par devis : « Devis accepté le … · bon de réservation BR-… ».

- [ ] **Étape 1 : tests qui échouent** de `createQuoteAction` : course d'un autre → message ; succès → redirection `?devis=1`.
- [ ] **Étapes 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE ; `pnpm test`, `typecheck`, `lint`.
- [ ] **Étape 5 :** `git commit -m "Devis : envoi depuis la fiche de la course"`

### Task 4: page du client `/devis/[jeton]`

**Fichiers :** créer `apps/web/src/app/devis/[token]/page.tsx`, `apps/web/src/app/devis/[token]/actions.ts` (+ test) ; modifier `README.md`.

- États : ouvert (trajet, date, véhicule, passagers, bagages, options, « Prix fixe, TTC », bouton « Accepter le devis », « Paiement : directement à votre chauffeur »), accepté (« Réservation confirmée », numéro du bon de réservation, date et heure d'acceptation), expiré ou révoqué (« Ce devis n'est plus valable », lien pour appeler le chauffeur), introuvable (404).
- [ ] **Étape 1 : tests qui échouent** de `acceptQuoteAction` : jeton mal formé → 404 ; devis expiré → message ; succès → redirection `/devis/<jeton>` ; deux appels → même résultat.
- [ ] **Étapes 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE ; `pnpm test`, `typecheck`, `lint`, `next build` sans les variables Neon Auth.
- [ ] **Étape 5 :** `git commit -m "Devis : page du client et acceptation en ligne"`
