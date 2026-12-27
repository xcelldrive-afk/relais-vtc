# Page de réservation du chauffeur : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche.

**Objectif :** chaque chauffeur vérifié a une page publique `/<son-lien>` à son nom. Le client y demande une course sans créer de compte : trajet, date, passagers, bagages, options ; il voit le prix fixe calculé avec la grille du chauffeur avant d'envoyer ; le chauffeur reçoit « Nouvelle demande de réservation » et, depuis la fiche, confirme, envoie un devis ou refuse.

**Architecture :** migration 0009 (message du client sur la course, liens réservés, `app.public_driver(slug)` et `app.public_booking_request(...)` appelées par le serveur seulement, notification `booking_request`, limite anti-abus). `lib/public-booking.ts` (validation, prix recalculé côté serveur avec `quote`). Pages `/[slug]` et `/[slug]/merci` (vouvoiement). Fiche de la course : bloc « Demande d'un client ».

**Spec :** plan Relais VTC (espace à la marque du chauffeur, page de réservation, réservation préalable) ; `CLAUDE.md` (règles 3, 5, 9) ; compétences vtc-booking-engine (prix figé, options seulement si le chauffeur est équipé) et vtc-seo-geo-france (page indexable, aucune fausse donnée).

**Hors de ce plan :** paiement en ligne, disponibilités du chauffeur et agenda Google, avis clients, réservation immédiate.

## Contraintes globales

- Page visible seulement pour un chauffeur vérifié qui a une grille de prix ; sinon 404.
- Prix recalculé côté serveur au moment de l'envoi, figé dans `price_versions` ; le client voit le même montant avant d'envoyer.
- Options proposées seulement si le chauffeur les a cochées dans ses tarifs.
- Prise en charge au plus tôt dans 1 h ; limite de 5 demandes par téléphone et par chauffeur sur 24 h ; champ piège contre les robots.
- Aucune fausse disponibilité ni faux avis ; le client lit « demande envoyée, le chauffeur la confirme ».
- Liens réservés (`espace`, `admin`, `devis`, `api`, `connexion`, `inscription`, `bienvenue`, `simulateur`…) interdits comme lien de chauffeur.

## Points à surveiller

1. **Prix trafiqué dans le formulaire** : le serveur ignore tout montant reçu et recalcule (Task 2).
2. **Option non proposée par le chauffeur** : refus (Task 1 et Task 2).
3. **Robot ou envoi répété** : champ piège, limite de 5 par 24 h (Task 1 et Task 2).
4. **Chauffeur non vérifié ou lien inconnu** : 404 (Task 1 et Task 2).
5. **Client déjà connu du chauffeur (même téléphone)** : rattaché à sa fiche, pas de doublon (Task 1).

---

### Task 1: migration 0009

**Fichiers :** `packages/db/migrations/0009_reservation_publique.sql`, `packages/db/tests/0009_reservation_publique.sql`, `packages/db/README.md`.

- [ ] Test qui échoue → migration → test vert (transaction annulée) → application sur `dev` → commit.

### Task 2: page publique et envoi de la demande

**Fichiers :** `apps/web/src/lib/public-booking.ts` (+ test), `apps/web/src/app/[slug]/page.tsx`, `request-form.tsx`, `actions.ts` (+ test), `apps/web/src/app/[slug]/merci/page.tsx`, `packages/shared/src/slug.ts` (liens réservés, + test).

- [ ] Tests qui échouent → implémentation → vert → commit.

### Task 3: demande sur la fiche du chauffeur

**Fichiers :** `apps/web/src/app/espace/courses/[id]/request.tsx`, `request-actions.ts` (+ test), fiche de la course, `apps/web/src/lib/booking-labels.ts`, `apps/web/src/lib/bookings/list.ts` (message du client).

- [ ] Tests qui échouent → implémentation → vert ; `pnpm test`, `typecheck`, `lint`, `next build` → commit.
