# Partager une course à un collègue : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** le chauffeur A partage une course confirmée qu'il ne peut pas faire, à un collègue précis ou à tout le réseau, avec une commission de 5 à 20 % (10 % proposé) ; il voit tout de suite ce que touchera le collègue. Le chauffeur B voit les courses qu'on lui propose, avec son montant net, et accepte : la course passe dans ses courses, il voit alors le nom et le téléphone du passager. A voit qui a pris la course et peut retirer une proposition tant que personne ne l'a acceptée. Suite du premier parcours de `CLAUDE.md`.

**Architecture :** la base contient déjà les partages (`app.shares`), les règles (pas de repartage, seul le détenteur partage, une offre ouverte par course, seuls les chauffeurs vérifiés proposent et acceptent) et la fonction `app.accept_share`. Ce plan ajoute une migration 0003 : une fonction de recherche de collègues vérifiés (l'annuaire public n'expose pas les identifiants), une fonction qui renvoie les offres reçues avec le strict nécessaire, et le contrôle des options dans `app.accept_share` (une course avec siège enfant ne peut être acceptée que par un chauffeur qui le propose). Côté appli : une bibliothèque `lib/sharing/`, la page « Partager », la page « Courses proposées » et l'état du partage sur la fiche de la course. Montants avec `computeSplit` (déjà dans `packages/shared/src/money.ts`, même formule que `app.compute_split`).

**Stack :** Next.js 15.5 (server actions), Vitest 2, `@relais/shared` (`computeSplit`, `PLATFORM_FEE_BP`, `SHARE_COMMISSION_BP`), Neon (`withUser`, RLS, `0001_socle.sql`, `0002`).

**Spec :** plan Relais VTC, sections « Partage des courses et commissions », « Statuts de la course », « Une appli simple, pensée pour l'entraide » : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7 ; maquette, écran 4 (Partager une course) : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB ; règles de `relais-vtc-projet` (commission 5 à 20 %, 10 % par défaut, pas de repartage, frais plateforme 5 % après Stripe, exemple 70 € → 54,95 € pour B).

**Branche de départ :** `bloc1-coller-une-demande`.

**Hors de ce plan :** groupes et favoris, « Je suis dispo », notifications (push, e-mail, SMS), choix parmi plusieurs volontaires, paiement et répartition réelle, factures de sous-traitance, score de fiabilité et pénalités, validation des chauffeurs par XCELL (page d'administration).

## Contraintes globales

- Commission en points de base, de 500 à 2000 ; valeur proposée : `drivers.default_share_commission_bp` du chauffeur (1000 par défaut).
- Montant affiché pour B = `computeSplit({ totalCents, platformFeeBp: PLATFORM_FEE_BP.share, sharerCommissionBp })`.driverCents, sur le prix figé de la course. Exemple de référence obligatoire en test : 70 € à 15 % → 54,95 €.
- B ne voit avant acceptation que : horaire, départ, arrivée, passagers, bagages, véhicule, options, son montant net, le nom de société de A. Jamais le client, le passager ni le prix payé par le client.
- Seuls les chauffeurs `verified` partagent et acceptent (règle existante de la base). Un chauffeur `pending` voit « Ta fiche doit être vérifiée par XCELL pour partager et recevoir des courses. ».
- Toutes les lectures et écritures passent par `withUser`. Les migrations ne vont que sur la branche Neon `dev` ; `main` reste inchangée.
- Expiration d'une offre : la plus proche entre 24 h après l'envoi et 1 h avant la prise en charge ; une course qui commence dans moins d'1 h ne se partage pas.

## Points à surveiller

1. **Deux collègues acceptent en même temps.** Un seul obtient la course ; l'autre voit « Un collègue a déjà pris cette course. ». Test SQL (Task 1) et test de l'action (Task 4).
2. **Offre expirée encore affichée** (page ouverte depuis longtemps). L'acceptation échoue proprement avec « Cette proposition a expiré. ». Test en Task 2.
3. **Course déjà partagée ou reçue d'un collègue.** Le bouton « Partager » n'apparaît pas ; un envoi forcé est refusé avec « Cette course ne peut plus être partagée. ». Test en Task 2.
4. **Option que B ne propose pas.** La course n'apparaît pas dans ses propositions et l'acceptation est refusée par la base. Test SQL en Task 1.
5. **Chauffeur non vérifié.** Ni partage ni acceptation ; message clair, pas d'erreur 500. Test en Task 2.

---

### Task 1: migration 0003 et test SQL

**Fichiers :**
- Créer : `packages/db/migrations/0003_partage.sql`, `packages/db/tests/0003_partage.sql`
- Modifier : `packages/db/README.md` (tableau d'état)

**Interfaces :**
- Produit (SQL, `GRANT EXECUTE … TO app_user`) :
  - `app.find_colleagues(q text) RETURNS TABLE (id uuid, display_name text, company_name text, city text)` : chauffeurs `verified`, hors moi, dont le nom, la société ou la ville contient `q` (sans accents ni casse, `q` de 2 caractères au moins), 10 au plus, triés par société. `SECURITY DEFINER`, réservée aux chauffeurs vérifiés (sinon aucune ligne).
  - `app.my_offers() RETURNS TABLE (share_id uuid, booking_id uuid, pickup_at timestamptz, pickup_address text, dropoff_address text, passengers smallint, luggage smallint, vehicle_category app.vehicle_cat, options jsonb, total_cents bigint, commission_bp integer, expires_at timestamptz, from_company text, targeted boolean)` : offres ouvertes et non expirées que je peux accepter (destinées à moi, ou au réseau quand je suis vérifié), en excluant celles dont une option n'est pas proposée par moi. `total_cents` sert au calcul du net côté serveur et n'est jamais envoyé au navigateur.
  - `app.accept_share` remplacée : mêmes règles qu'avant, plus refus `'Option non proposée'` (P0001) si une option de la course n'est pas dans mes `driver_options` disponibles.
- Extension `unaccent` (créée si absente) pour la recherche.

- [ ] **Étape 1 : écrire le test SQL qui échoue** (`0003_partage.sql`, style de `0001`, fin par `TESTS_OK`) : A partage à tout le réseau ; C (vérifié, propose le siège enfant) voit l'offre dans `app.my_offers()` sans voir le passager ; D (vérifié, ne propose pas le siège enfant) ne la voit pas et `app.accept_share` lui est refusée ; E (non vérifié) ne voit rien et ne trouve personne avec `find_colleagues` ; C accepte ; un second `accept_share` par un autre chauffeur échoue ; `find_colleagues('test')` vu par A ne renvoie pas A ; offre expirée (mise à jour de `expires_at` par le rôle propriétaire) absente de `my_offers`.
- [ ] **Étape 2 : le lancer sur `dev` sans la migration** (outil Neon `run_sql`, branche `br-broad-water-bgn70qae`, base `relais`) → ÉCHEC (`app.my_offers` n'existe pas).
- [ ] **Étape 3 : écrire la migration.**
- [ ] **Étape 4 : migration + test dans une seule transaction annulée** (`run_sql_transaction`) → `ERROR: TESTS_OK` ; puis appliquer la migration sur `dev` ; relancer le test seul → `TESTS_OK` ; vérifier qu'aucune donnée `(test)` ne reste.
- [ ] **Étape 5 :** mettre à jour le tableau de `packages/db/README.md` ; `git commit -m "Base : partage (recherche de collègues, offres reçues, contrôle des options)"`

### Task 2: bibliothèque de partage

**Fichiers :**
- Créer : `apps/web/src/lib/sharing/shares.ts`, `apps/web/src/lib/sharing/shares.test.ts`

**Interfaces :**
- Consomme : `withUser`, `computeSplit`, `PLATFORM_FEE_BP`, `SHARE_COMMISSION_BP`, fonctions SQL de la Task 1.
- Produit :

```ts
export type Colleague = { id: string; displayName: string; companyName: string; city: string | null };
export type ShareState = { shareId: string; status: "offered" | "accepted"; toCompany: string | null; acceptedByCompany: string | null; commissionBp: number; expiresAt: Date } | null;
export type Offer = { shareId: string; bookingId: string; pickupAt: Date; pickupAddress: string; dropoffAddress: string; passengers: number; luggage: number; vehicleCategory: string; options: Partial<Record<OptionKind, number>>; netCents: number; expiresAt: Date; fromCompany: string; targeted: boolean };
export class ShareError extends Error { reason: "not_verified" | "not_shareable" | "too_late" | "commission" | "expired" | "taken" | "option" | "not_found" }
export function netForColleague(totalCents: number, commissionBp: number): number;
export function offerExpiry(pickupAt: Date, now: Date): Date | null; // null si moins d'1 h avant la prise en charge
export async function findColleagues(driverId: string, q: string): Promise<Colleague[]>;
export async function getShareState(driverId: string, bookingId: string): Promise<ShareState>;
export async function shareBooking(driverId: string, input: { bookingId: string; toDriverId: string | null; commissionBp: number }, now?: Date): Promise<{ shareId: string }>;
export async function cancelShare(driverId: string, shareId: string): Promise<void>;
export async function listMyOffers(driverId: string): Promise<Offer[]>;
export async function acceptOffer(driverId: string, shareId: string): Promise<{ bookingId: string }>;
```

`shareBooking` : vérifie le statut `verified` (sinon `not_verified`), la commission (sinon `commission`), lit la course (détenue par moi, `confirmed`, source différente de `share`, sans offre ouverte ou acceptée, sinon `not_shareable`), calcule l'expiration (sinon `too_late`), puis `INSERT INTO app.shares (id, booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)`. Les erreurs de la base sont traduites : `Une course déjà partagée…`, `Seule une course confirmée…`, violation de `shares_one_live_per_booking` → `not_shareable`. `acceptOffer` appelle `SELECT booking_id FROM app.accept_share(id)` et traduit `Offre expirée` → `expired`, `Offre indisponible` → `taken`, `Option non proposée` → `option`, `Réservé aux chauffeurs vérifiés` → `not_verified`, `Cette offre ne vous est pas destinée` → `not_found`. `listMyOffers` calcule `netCents` et n'expose pas `total_cents`.

- [ ] **Étape 1 : tests qui échouent** (faux `withUser` de `test-utils/fake-db.ts`) : `netForColleague(7000, 1500) === 5495` ; `offerExpiry` (course dans 3 jours → envoi + 24 h ; course dans 5 h → prise en charge − 1 h ; course dans 30 min → `null`) ; partage par un chauffeur `pending` → `not_verified` sans insertion ; commission 2500 → `commission` ; course reçue d'un collègue → `not_shareable` ; course dans 30 min → `too_late` ; partage réseau → `to_driver_id` nul dans l'insertion ; acceptation « Offre expirée » → `expired` ; « Offre indisponible » → `taken` ; `listMyOffers` ne renvoie pas de clé `totalCents` et calcule le net ; `findColleagues` avec 1 caractère → `[]` sans requête.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- shares` → ÉCHEC.
- [ ] **Étape 3 : implémenter.**
- [ ] **Étape 4 :** `pnpm --filter @relais/web test`, `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Partage : bibliothèque (partager, retirer, offres reçues, accepter)"`

### Task 3: page « Partager » et état du partage sur la course

**Fichiers :**
- Créer : `apps/web/src/app/espace/courses/[id]/partager/page.tsx`, `apps/web/src/app/espace/courses/[id]/partager/share-form.tsx`, `apps/web/src/app/espace/courses/[id]/partager/actions.ts`, `apps/web/src/app/espace/courses/[id]/partager/actions.test.ts`
- Modifier : `apps/web/src/app/espace/courses/[id]/page.tsx`, `apps/web/src/lib/bookings/list.ts` (ajouter `source` et `ownerDriverId` au détail)

**Interfaces :**
- Consomme : Task 2.
- Produit : `searchColleaguesAction(q: string): Promise<Colleague[]>`, `shareAction(prev, form): Promise<FormState>` (redirige vers `/espace/courses/{id}?partagee=1`), `cancelShareAction(form): Promise<void>`.

Page (maquette écran 4) : récapitulatif court de la course ; choix « Tout le réseau » ou « Un collègue » (champ de recherche, suggestions « Société · Ville ») ; curseur et champ de commission de 5 à 20 % par pas de 1 %, valeur de départ = commission par défaut du chauffeur ; en direct : « Ta commission : 10,31 € · Ton collègue touche : 54,95 € · Frais : 4,74 € » (`computeSplit` dans le navigateur, sur le prix figé) ; mention « Le client reste le tien. » ; bouton « Partager la course ». Fiche de la course : pour le détenteur, bouton « Partager » si la course est partageable ; bandeau « Proposée à tout le réseau jusqu'à 14:30 » ou « Proposée à Goloire Cab » avec « Retirer la proposition » ; « Prise par VTC Nantes » une fois acceptée. Pour B : bandeau « Course partagée par {société de A} · tu touches {net} ».

- [ ] **Étape 1 : tests qui échouent** (actions) : partage réussi → redirection ; `ShareError("not_verified")` → message de la contrainte globale ; `ShareError("too_late")` → « La course commence dans moins d'une heure : appelle directement un collègue. » ; `ShareError("not_shareable")` → « Cette course ne peut plus être partagée. » ; recherche de 1 caractère → `[]`.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- partager` → ÉCHEC.
- [ ] **Étape 3 : implémenter.**
- [ ] **Étape 4 :** tests, types, lint, `build` sans variables Neon Auth → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Partage : page Partager et état du partage sur la course"`

### Task 4: page « Courses proposées » et acceptation

**Fichiers :**
- Créer : `apps/web/src/app/espace/propositions/page.tsx`, `apps/web/src/app/espace/propositions/accept-button.tsx`, `apps/web/src/app/espace/propositions/actions.ts`, `apps/web/src/app/espace/propositions/actions.test.ts`
- Modifier : `apps/web/src/app/espace/page.tsx` (lien « Courses proposées » avec le nombre d'offres), `README.md`

**Interfaces :**
- Consomme : `listMyOffers`, `acceptOffer`, `ShareError` (Task 2).
- Produit : `acceptOfferAction(prev, form): Promise<FormState>` (redirige vers `/espace/courses/{bookingId}?acceptee=1`).

Page : liste triée par heure ; chaque carte : jour et heure, départ → arrivée, passagers, bagages, options, véhicule, « Pour toi : 54,95 € », « Partagée par {société} », « Pour toi seulement » si l'offre m'est destinée, fin de validité ; bouton « Accepter ». Liste vide : « Aucune course proposée pour l'instant. ». Chauffeur non vérifié : message de la contrainte globale. Après acceptation, la fiche de la course affiche « Course acceptée. Le passager : {nom}, {téléphone}. ».

- [ ] **Étape 1 : tests qui échouent** (actions) : acceptation réussie → redirection ; `taken` → « Un collègue a déjà pris cette course. » ; `expired` → « Cette proposition a expiré. » ; `option` → « Il te manque une option demandée pour cette course. » ; sans session → `/connexion`.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- propositions` → ÉCHEC.
- [ ] **Étape 3 : implémenter.**
- [ ] **Étape 4 :** `pnpm test`, `pnpm typecheck`, lint, `build` sans variables Neon Auth → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Partage : courses proposées et acceptation"`
