# Créer une course depuis l'espace chauffeur : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** le chauffeur connecté renseigne ses tarifs, puis crée une course pour un de ses clients : il colle la demande (ou remplit à la main), le simulateur donne le prix selon sa grille, il enregistre. La course est confirmée avec son prix figé, il la retrouve dans sa liste et prévient le client avec les messages prêts. C'est le début du premier parcours de `CLAUDE.md`.

**Architecture :** tout passe par des server actions et `withUser` (RLS). Les écritures d'une course tiennent dans une seule transaction Neon HTTP (non interactive) : les identifiants (course, client, version de prix) sont générés côté serveur avec `crypto.randomUUID()`, ce qui permet d'écrire les requêtes à l'avance. Ordre imposé par les déclencheurs existants : course en `draft` sans prix → passager, options → version de prix → `price_version_id` → `app.set_booking_status(id, 'confirmed')`. Le calcul du trajet sort de la route `/api/trajet` dans `apps/web/src/lib/route.ts`, réutilisé par l'estimation et par l'enregistrement. Le prix est recalculé côté serveur à l'enregistrement (jamais pris du navigateur) avec `quote()`.

**Stack :** Next.js 15.5 (server actions), zod 4, Vitest 2, `@relais/shared` (`quote`, `normalizeDraft`, `renderMessage`, `whatsappLink`), Neon (`withUser`, RLS, déclencheurs de `0001_socle.sql`).

**Spec :** plan Relais VTC, sections « L'espace de chaque chauffeur », « Son véhicule, ses tarifs et ses options », « Simulateur de trajet », « Statuts de la course » : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7 ; maquette, écrans 3 (Nouvelle course), 7 (Mes tarifs), 13 (Coller une demande), 14 (Messages prêts) : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB ; `CLAUDE.md` (premier parcours, prix figés).

**Branche de départ :** `bloc1-coller-une-demande`.

**Hors de ce plan :** forfaits aéroport et gare, majorations de nuit et du dimanche, bon de réservation en PDF et factures, devis accepté en ligne, partage de la course à un collègue, modification et annulation d'une course, synchronisation Google Agenda, page publique du chauffeur.

## Contraintes globales

- Montants en centimes ; affichage avec `formatEuros`.
- Le prix enregistré est recalculé côté serveur avec la grille du chauffeur au moment de l'enregistrement, puis figé dans `app.price_versions` ; une modification ultérieure de la grille ne change pas une course confirmée (déjà garanti par la base).
- Une option n'est proposée que si le chauffeur l'a cochée dans ses tarifs (`driver_options.available`), au prix qu'il a fixé (0 = offert).
- Heures saisies et affichées en heure de Paris ; `pickup_at` enregistré en UTC.
- Toutes les lectures et écritures passent par `withUser` ; aucune requête chauffeur avec le rôle propriétaire.
- Textes au tutoiement côté chauffeur, messages au client au vouvoiement. Boutons et champs d'au moins 44 px.
- Rien n'est créé sans un clic « Enregistrer la course » du chauffeur ; « coller une demande » ne fait que pré-remplir.

## Points à surveiller

1. **Chauffeur sans tarifs.** La page « Nouvelle course » le renvoie vers « Mes tarifs » avec une phrase claire, au lieu d'un prix à 0 €. Test en Task 4.
2. **Option demandée que le chauffeur n'a pas.** Le brouillon collé contient un rehausseur, le chauffeur n'en propose pas : l'option est signalée « tu ne proposes pas cette option », non ajoutée, et l'enregistrement refuse une option non proposée. Test en Task 4.
3. **Heure passée ou changement d'heure.** Une course à une heure déjà passée est refusée ; « 2027-03-28T02:30 » (heure qui n'existe pas à Paris) est lue sans planter. Test en Task 1 et Task 4.
4. **Double clic sur « Enregistrer ».** Une seule course est créée : une clé d'envoi (uuid généré à l'ouverture du formulaire) sert d'identifiant de course, et un second envoi avec la même clé renvoie la course existante. Test en Task 4.
5. **Prix modifié dans le navigateur.** Le prix envoyé par le formulaire est ignoré ; seul le calcul serveur compte. Test en Task 4.

---

### Task 1: heure de Paris partagée

**Fichiers :**
- Créer : `packages/shared/src/paris-time.ts`, `packages/shared/src/paris-time.test.ts`
- Modifier : `packages/shared/src/intake.ts` (utiliser `parisLocalToUtc` au lieu de sa copie privée), `packages/shared/src/index.ts`

**Interfaces :**
- Produit : `parisLocalToUtc(local: string): Date | null` (format `YYYY-MM-DDTHH:mm`) et `toParisLocal(d: Date): string` (même format), `formatParis(d: Date): string` (« ven. 18/12 · 06:00 »).

- [ ] **Étape 1 : tests qui échouent** — hiver (`2026-12-18T06:00` → `2026-12-18T05:00:00Z`), été (`2027-07-01T06:00` → `04:00Z`), aller-retour `toParisLocal(parisLocalToUtc(x)) === x`, chaîne illisible → `null`, heure inexistante `2027-03-28T02:30` → une date valide (pas `null`, pas d'exception), `formatParis(new Date("2026-12-18T05:00:00Z")) === "ven. 18/12 · 06:00"`.
- [ ] **Étape 2 :** `pnpm --filter @relais/shared test -- paris-time` → ÉCHEC.
- [ ] **Étape 3 : implémenter** (reprendre l'algorithme de `intake.ts`, qui l'importe ensuite).
- [ ] **Étape 4 :** `pnpm --filter @relais/shared test` → RÉUSSITE (tests de `intake` compris).
- [ ] **Étape 5 :** `git commit -m "Heure de Paris partagée"`

### Task 2: mes tarifs et mes options

**Fichiers :**
- Créer : `apps/web/src/lib/drivers/tariffs.ts`, `apps/web/src/lib/drivers/tariffs.test.ts`, `apps/web/src/app/espace/tarifs/page.tsx`, `apps/web/src/app/espace/tarifs/tariffs-form.tsx`, `apps/web/src/app/espace/tarifs/actions.ts`
- Modifier : `apps/web/src/app/espace/page.tsx` (liens « Mes tarifs », « Mes courses », « Nouvelle course »)

**Interfaces :**
- Consomme : `requireDriverId`, `withUser`, `OptionKind`, `Tariff`.
- Produit :

```ts
export type DriverPricing = { tariff: Tariff | null; options: Partial<Record<OptionKind, number>> }; // options proposées → prix en centimes
export async function getDriverPricing(driverId: string): Promise<DriverPricing>;
export const tariffsInput; // zod : base, perKm, perMin, minimum en euros (« 8,50 » accepté), options proposées et leur prix
export class TariffsInputError extends Error { field: string }
export async function saveDriverPricing(driverId: string, input: unknown): Promise<void>;
```

`saveDriverPricing` : une transaction `withUser` : `INSERT INTO app.driver_tariffs … ON CONFLICT (driver_id) DO UPDATE SET …, updated_at = now()`, puis pour les 7 options une ligne `app.driver_options (driver_id, kind, price_cents, available)` en `ON CONFLICT (driver_id, kind) DO UPDATE`. Bornes : prise en charge et minimum de 0 à 200 €, prix au km de 0 à 20 €, prix à la minute de 0 à 5 €, option de 0 à 100 €. L'option `waiting` n'est pas affichée (attente : plan suivant) mais reste enregistrée non proposée.

Page `/espace/tarifs` (maquette écran 7) : quatre champs en euros, puis une ligne par option (case « Je propose », prix, « 0 = offert »). Bouton « Enregistrer mes tarifs » ; message « Tarifs enregistrés. » ; lien vers « Nouvelle course ».

- [ ] **Étape 1 : tests qui échouent** (`withUser` simulé comme dans `create-profile.test.ts`) : lecture sans grille → `{ tariff: null, options: {} }` ; lecture avec grille et deux options proposées dont une offerte ; enregistrement « 8,50 » → `850` ; prix au km de 25 € → `TariffsInputError("perKm")` sans requête ; option non cochée enregistrée `available = false` ; les 7 options sont écrites.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- tariffs` → ÉCHEC.
- [ ] **Étape 3 : implémenter** la bibliothèque, l'action (`saveTariffsAction(prev, form)`, `NotSignedInError` → `/connexion`, `NoDriverProfileError` → `/bienvenue`), puis la page.
- [ ] **Étape 4 :** `pnpm --filter @relais/web test`, `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Espace chauffeur : mes tarifs et mes options"`

### Task 3: trajet et prix côté serveur

**Fichiers :**
- Créer : `apps/web/src/lib/route.ts`, `apps/web/src/lib/route.test.ts`, `apps/web/src/lib/bookings/price.ts`, `apps/web/src/lib/bookings/price.test.ts`
- Modifier : `apps/web/src/app/api/trajet/route.ts` (n'utilise plus que `lib/route.ts`)

**Interfaces :**
- Produit :

```ts
// route.ts
export type Point = { lon: number; lat: number };
export type Route = { distanceM: number; durationS: number; source: "google" | "estimation" };
export function inFrance(p: Point): boolean;
export async function computeRoute(from: Point, to: Point, fetchFn?: typeof fetch): Promise<Route>;
// bookings/price.ts
export class NoTariffError extends Error {}
export async function priceRide(driverId: string, ride: { from: Point; to: Point; options: Partial<Record<OptionKind, number>> }): Promise<{ route: Route; quote: Quote }>;
```

`computeRoute` reprend exactement le calcul actuel de `/api/trajet` (Google Routes si `GOOGLE_MAPS_API_KEY`, sinon distance à vol d'oiseau × 1,3 et 45 km/h + 3 min). `priceRide` lit `getDriverPricing`, lève `NoTariffError` sans grille, laisse remonter `OptionUnavailableError` de `quote()`.

- [ ] **Étape 1 : tests qui échouent** : `computeRoute` sans clé = même estimation qu'aujourd'hui (Gare de Nantes → Aéroport Nantes Atlantique, valeur calculée une fois avec l'ancienne route et figée dans le test) ; avec clé et `fetchFn` simulé → `source: "google"` ; erreur Google → estimation ; `priceRide` sans grille → `NoTariffError` ; avec grille 8 € + 2 €/km sur 25 km → `5800` ; option non proposée → `OptionUnavailableError`.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- route price` → ÉCHEC.
- [ ] **Étape 3 : implémenter**, puis réécrire `/api/trajet` pour appeler `computeRoute` (réponse JSON inchangée).
- [ ] **Étape 4 :** `pnpm --filter @relais/web test`, `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Trajet et prix calculés côté serveur"`

### Task 4: enregistrer une course

**Fichiers :**
- Créer : `apps/web/src/lib/bookings/create-booking.ts`, `apps/web/src/lib/bookings/create-booking.test.ts`

**Interfaces :**
- Consomme : `priceRide`, `NoTariffError` (Task 3), `parisLocalToUtc` (Task 1), `normalizePhone`, `withUser`.
- Produit :

```ts
export const bookingInput; // zod
export type BookingInput = {
  submissionId: string;                 // uuid généré à l'ouverture du formulaire = id de la course
  pickup: { label: string; lon: number; lat: number };
  dropoff: { label: string; lon: number; lat: number };
  pickupAt: string;                     // "YYYY-MM-DDTHH:mm", Paris
  passengers: number;                   // 1 à 8
  luggage: number;                      // 0 à 12
  vehicleCategory: "berline" | "van" | "premium" | "electrique";
  options: Partial<Record<OptionKind, number>>; // quantité 1 à 4
  client: { id: string } | { fullName: string; phone?: string };
  passengerName?: string;               // par défaut : nom du client
  notes?: string;                       // 500 caractères au plus, visibles du chauffeur qui roule
};
export class BookingInputError extends Error { field: string }
export async function createBooking(driverId: string, input: unknown, now?: Date): Promise<{ bookingId: string; reference: string; totalCents: number }>;
```

Étapes : valider ; refuser une heure passée (`pickupAt`) ; si la course `submissionId` existe déjà pour ce chauffeur, la renvoyer sans rien écrire ; `priceRide` ; puis une seule transaction `withUser` : (client nouveau) `INSERT INTO app.clients (id, owner_driver_id, full_name, phone)` ; `INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point, pickup_at, passengers, luggage, vehicle_category, driver_notes) VALUES (…, 'own', 'draft', …, ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography, …)` ; `INSERT INTO app.booking_passengers` ; une ligne `app.booking_options` par option ; `INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown)` avec `breakdown = { lines, rideCents, optionsCents, minimumApplied, routeSource }` ; `UPDATE app.bookings SET price_version_id = … WHERE id = …` ; `SELECT reference FROM app.set_booking_status(id, 'confirmed')`. Un client existant (`client.id`) est vérifié par la RLS (une course ne peut pointer que vers un client visible : si l'insertion échoue sur la clé étrangère, `BookingInputError("client")`).

- [ ] **Étape 1 : tests qui échouent** (`withUser` simulé, `priceRide` simulé) : course complète → requêtes dans l'ordre ci-dessus, statut final `confirmed`, `{ bookingId: submissionId, reference, totalCents: 5800 }` ; nouveau client avec téléphone → `+33…` enregistré ; heure passée → `BookingInputError("pickupAt")` sans requête d'écriture ; `NoTariffError` remonte ; option non proposée → `BookingInputError("options")` ; second envoi même `submissionId` → course existante, aucune écriture ; un champ `price` dans l'entrée est ignoré (le total vient de `priceRide`) ; passager par défaut = nom du client ; notes de 600 caractères → `BookingInputError("notes")`.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- create-booking` → ÉCHEC.
- [ ] **Étape 3 : implémenter `createBooking`.**
- [ ] **Étape 4 :** `pnpm --filter @relais/web test`, `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 : test SQL sur la base** — ajouter `packages/db/tests/0002_creer_course.sql` (même style que `0001_parcours.sql`, données fictives, fin par `TESTS_OK`) : un chauffeur vérifié crée client, course `draft`, passager, option, version de prix, puis confirme ; un autre chauffeur ne voit ni la course ni le client ; une course ne peut pas pointer vers le client d'un autre chauffeur. Le lancer sur la branche Neon `dev` (comme le test 0001 : l'exception finale annule toutes les écritures ; jamais sur `main`), vérifier `ERROR: TESTS_OK`, puis vérifier qu'aucune donnée de test ne reste (`SELECT count(*) FROM app.profiles WHERE display_name LIKE '%(test)'` → 0).
- [ ] **Étape 6 :** `git commit -m "Enregistrer une course : prix figé, client, passager, options"`

### Task 5: page « Nouvelle course »

**Fichiers :**
- Créer : `apps/web/src/app/espace/courses/nouvelle/page.tsx`, `apps/web/src/app/espace/courses/nouvelle/new-ride-form.tsx`, `apps/web/src/app/espace/courses/nouvelle/actions.ts`, `apps/web/src/app/espace/courses/nouvelle/actions.test.ts`, `apps/web/src/app/espace/courses/nouvelle/paste-panel.tsx`
- Modifier : `apps/web/src/app/simulateur/address-field.tsx` (déplacé vers `apps/web/src/components/address-field.tsx`, import du simulateur mis à jour)

**Interfaces :**
- Consomme : `createBooking`, `BookingInputError` (Task 4), `priceRide`, `NoTariffError` (Task 3), `getDriverPricing` (Task 2), `/api/demandes/analyser`, `RideDraft`.
- Produit : `estimateAction(input): Promise<{ totalCents: number; lines: QuoteLine[]; distanceM: number; durationS: number; routeSource: string } | { error: string }>` et `createBookingAction(prev, form): Promise<FormState>` (redirige vers `/espace/courses/{id}?nouvelle=1`).

Page (maquette écrans 3 et 13) : rendu serveur qui lit `getDriverPricing` ; sans grille, carte « Renseigne d'abord tes tarifs » et lien. Sinon formulaire client : en haut « Coller une demande » (zone de texte, bouton « Ajouter une capture » et « Ajouter un vocal », envoi à `/api/demandes/analyser`) ; le brouillon pré-remplit départ et arrivée (texte placé dans le champ d'adresse, à confirmer en choisissant une suggestion), date et heure, passagers, bagages, véhicule, options proposées, client (reconnu : « Sophie Leroy · déjà 3 courses » ; sinon nom et téléphone), notes ; les champs de `uncertain` ont une bordure ambre et « À vérifier » ; `optionChoices` affiche les boutons de choix ; une option du brouillon non proposée affiche « Tu ne proposes pas : rehausseur ». Le prix s'affiche dès que départ et arrivée sont choisis (`estimateAction`, recalculé à chaque changement), avec le détail des lignes et « Prix selon ta grille ». Bouton « Enregistrer la course ».

- [ ] **Étape 1 : tests qui échouent** (actions, avec `requireDriverId`, `priceRide`, `createBooking` simulés) : estimation sans grille → `{ error: "Renseigne d'abord tes tarifs." }` ; estimation → total et lignes ; enregistrement réussi → redirection `/espace/courses/{id}?nouvelle=1` ; `BookingInputError("pickupAt")` → « Cette heure est déjà passée. » ; sans session → `/connexion`.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- nouvelle` → ÉCHEC.
- [ ] **Étape 3 : implémenter** les actions puis la page et ses composants.
- [ ] **Étape 4 :** `pnpm --filter @relais/web test`, `pnpm typecheck`, `pnpm --filter @relais/web lint`, puis `pnpm --filter @relais/web build` **sans** variables Neon Auth → RÉUSSITE pour les quatre.
- [ ] **Étape 5 :** `git commit -m "Espace chauffeur : nouvelle course avec coller une demande et prix"`

### Task 6: mes courses et prévenir le client

**Fichiers :**
- Créer : `apps/web/src/lib/bookings/list.ts`, `apps/web/src/lib/bookings/list.test.ts`, `apps/web/src/app/espace/courses/page.tsx`, `apps/web/src/app/espace/courses/[id]/page.tsx`, `apps/web/src/app/espace/courses/[id]/notify.tsx`
- Modifier : `README.md` (pages de l'espace chauffeur)

**Interfaces :**
- Consomme : `renderMessage`, `whatsappLink`, `smsLink`, `formatParis`, `withUser`.
- Produit :

```ts
export type BookingSummary = { id: string; reference: string; pickupAt: Date; pickupAddress: string; dropoffAddress: string; status: string; totalCents: number; clientName: string | null };
export async function listUpcomingBookings(driverId: string, now?: Date): Promise<BookingSummary[]>; // courses à venir détenues ou roulées par le chauffeur, de la plus proche à la plus lointaine, 100 au plus
export type BookingDetail = BookingSummary & { passengerName: string | null; passengerPhone: string | null; passengers: number; luggage: number; options: Partial<Record<OptionKind, number>>; lines: QuoteLine[]; notes: string | null };
export async function getBooking(driverId: string, id: string): Promise<BookingDetail | null>;
```

`getBooking` lit le passager avec `app.booking_passenger(id)` (jamais la table directement). `/espace/courses` : liste par jour (« Aujourd'hui », « Demain », puis la date), état de la course, prix ; bouton « Nouvelle course ». `/espace/courses/[id]` : récapitulatif ; avec `?nouvelle=1`, bandeau « Course enregistrée » ; bloc « Prévenir le client » (maquette écran 14) : étapes Confirmation, En route, Sur place, Retard (+5, +10, +15 min), Course terminée, langue FR/EN, aperçu, liens « Ouvrir dans WhatsApp » et « Envoyer par SMS » vers le téléphone du passager ; sans téléphone, les liens sont remplacés par « Ajoute le téléphone du passager pour le prévenir. ». Le véhicule du message est le premier véhicule actif du chauffeur (« Peugeot 508 ») ou, à défaut, « votre chauffeur ».

- [ ] **Étape 1 : tests qui échouent** (`withUser` simulé) : liste triée et convertie (`total_cents` texte → nombre, `pickup_at` → `Date`) ; course d'un autre chauffeur → `getBooking` renvoie `null` (zéro ligne) ; le passager est lu par `app.booking_passenger` ; identifiant non uuid → `null` sans requête.
- [ ] **Étape 2 :** `pnpm --filter @relais/web test -- list` → ÉCHEC.
- [ ] **Étape 3 : implémenter** la bibliothèque puis les deux pages.
- [ ] **Étape 4 :** `pnpm test`, `pnpm typecheck`, `pnpm --filter @relais/web lint`, `pnpm --filter @relais/web build` sans variables Neon Auth → RÉUSSITE.
- [ ] **Étape 5 :** `git commit -m "Espace chauffeur : mes courses et prévenir le client"`
