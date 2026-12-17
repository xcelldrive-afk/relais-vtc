# Partenaires apporteurs (v1) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un chauffeur enregistre ses partenaires apporteurs (hôtel, restaurant, agence…), leur donne un lien et un QR code vers sa page de réservation ; les courses venues par ce lien (ou rattachées à la main) portent le partenaire et sa commission figée ; le chauffeur voit, mois par mois, ce qu'il doit à chacun.

**Architecture:** Migration 0011 : `app.partners` (RLS « own », pas de suppression, code public de 8 caractères), `bookings.partner_id` + `partner_commission_bp` figé par déclencheur (partenaire du détenteur et actif, course non close), `public_booking_request` accepte `partnerCode`, `app.public_partner(slug, code)` pour afficher « Recommandé par ». Côté web : module `lib/partners.ts`, pages `/espace/partenaires`, QR code SVG (`qrcode`), sélection « Apporté par » sur la fiche d'une course.

**Tech Stack:** PostgreSQL, Next.js 15, Vitest, `qrcode` (npm).

**Spec:** compétence relais-vtc-projet (« Partenaire apporteur non chauffeur : hôtels, restaurants, agences, tour-opérateurs, guides, secrétariats médicaux (courses non conventionnées, aucune donnée de santé), EHPAD, campings, concessionnaires auto et moto. Commission 5 à 15 % (10 % par défaut), virement ou bons d'achat Amazon. ») et demande « Continue » de Mehdi du 17/12. Décisions prises pour lui (v1) : la commission est due par le chauffeur détenteur, calculée sur le prix TTC des courses terminées, figée à la réservation ; aucun versement dans l'appli pour l'instant (virement ou bons d'achat plus tard, après validation juridique du statut d'apporteur) ; pas encore de compte de connexion pour le partenaire ; un code inconnu ou désactivé n'empêche pas la réservation (elle est simplement sans partenaire).

## Global Constraints

- Aucune donnée de santé (secrétariats médicaux, EHPAD : nom, horaire, adresses seulement) — rappelé dans le formulaire.
- Aucun paiement réel ; montant « dû » affiché comme indicatif, mention de validation juridique.
- Fonctions SECURITY DEFINER : `REVOKE ALL … FROM PUBLIC`. Migration sur `dev` seulement.
- Tutoiement côté chauffeur, vouvoiement sur la page publique.

## Review Focus

- Code de partenaire d'un autre chauffeur dans l'URL de ma page → ignoré (pas d'attribution croisée).
- Modifier la commission d'un partenaire → les courses déjà réservées gardent l'ancienne.
- Rattacher un partenaire à une course terminée ou annulée → refusé.
- Partenaire désactivé → son lien ne rattache plus, l'historique reste.
- `?p=` avec majuscules, espaces ou caractères spéciaux → normalisé ou ignoré, jamais d'erreur.

---

### Task 1: Migration 0011 et test SQL

**Files:** Create `packages/db/migrations/0011_partenaires.sql`, `packages/db/tests/0011_partenaires.sql`

- [ ] Test : RLS (B ne voit ni ne modifie les partenaires de A), code par défaut `^[a-z0-9]{8}$`, code non modifiable par app_user, déclencheur (commission figée, partenaire d'un autre ou inactif refusé, course close refusée, retrait → commission nulle), demande publique avec code (rattachée, notification « via »), code inconnu / d'un autre chauffeur / inactif ignoré, `public_partner`.
- [ ] Rouge (objets absents), vert avec la migration dans la transaction annulée, application sur dev ; commit.

### Task 2: Module partenaires

**Files:** Create `apps/web/src/lib/partners.ts`, `partners.test.ts`

**Interfaces:** `PARTNER_KINDS` (libellés) ; `parsePartner(input) → PartnerInput` (lève `PartnerInputError(field)`) ; `listPartners(driverId, month)` → `{ id, name, kind, code, commissionBp, active, rides, revenueCents, commissionCents }[]` (mois de Paris, courses terminées) ; `getPartner(driverId, id, month)` (+ `rides[]`) ; `createPartner`, `updatePartner` ; `partnerLink(origin, slug, code)` ; `setBookingPartner(driverId, bookingId, partnerId|null)` (erreur claire si course close) ; `normalizePartnerCode(v) → string|null`.

- [ ] Tests, rouge, vert ; commit.

### Task 3: Pages partenaires, QR code, page publique, fiche de course

**Files:** Create `apps/web/src/app/espace/partenaires/{page.tsx,new-partner-form.tsx,actions.ts}`, `[id]/{page.tsx,partner-form.tsx,actions.ts}`, `[id]/qr/route.ts` ; Modify `apps/web/src/lib/public-booking.ts` (+ test), `apps/web/src/app/[slug]/{page.tsx,request-form.tsx,actions.ts}`, `apps/web/src/lib/bookings/list.ts` (partenaire de la course), `apps/web/src/app/espace/courses/[id]/page.tsx` (+ bloc « Apporté par »), `apps/web/src/app/espace/page.tsx`, `README.md`, `packages/db/README.md`.

- [ ] `submitPublicRequest` transmet `partnerCode` normalisé ; `getPublicPartner(slug, code)`.
- [ ] Suite, typecheck, lint, build ; commit et push.
