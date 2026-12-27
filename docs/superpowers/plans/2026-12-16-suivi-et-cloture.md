# Suivi et clôture d'une course : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche.

**Objectif :** terminer le premier parcours de `CLAUDE.md`. Le chauffeur qui roule fait avancer la course (« Je pars », « Je suis arrivé », « Client à bord », « Course terminée », « Client absent ») ; le détenteur est prévenu à chaque étape ; à la fin, la répartition est écrite au registre (mode test) et les factures sont créées et numérotées.

**Architecture :** migration 0007 : déclencheur sur le changement de statut d'une course (notification au détenteur ou au chauffeur qui roule ; clôture à « terminée ») ; `app.close_ride` (répartition par `app.record_booking_settlement`, facture de transport du détenteur au client, facture de sous-traitance du chauffeur qui roule au détenteur) ; documents enrichis (intitulé, montant TTC, taux de TVA, mode test) ; lecture des factures limitée. Côté appli : `lib/rides/progress.ts`, bloc « Suivi » sur la fiche de la course.

**Spec :** plan Relais VTC (Claude Docs), sections réservation, partage, facturation ; `CLAUDE.md` (« Premier parcours à livrer », règles 3, 6 et 7) ; compétences relais-vtc-projet et vtc-booking-engine (exemple de référence : 70 € à 15 % → 1,30 € Stripe, 3,44 € plateforme, 10,31 € partageur, 54,95 € chauffeur qui roule).

**Branche :** `bloc1-coller-une-demande`.

**Hors de ce plan :** paiement Stripe (test puis réel), PDF des factures (Factur-X), facture mensuelle de commission XCELL, suivi GPS (appli mobile).

## Contraintes globales

- Statuts et droits déjà en base (`app.status_transition_allowed`, `app.set_booking_status`) : le chauffeur qui roule seul fait avancer la course ; seul le détenteur annule.
- Clôture idempotente : une seule répartition (clé `settle:<course>`), une seule facture par émetteur et par course.
- Numéros sans trou par émetteur (`FA-2026-00001`, compteur de la migration 0005).
- Le chauffeur qui roule ne voit jamais le prix payé par le client : il lit ses propres documents et les bons de la course, pas la facture du détenteur.
- Tout est en mode test (`test_mode = true`) : aucun paiement réel avant la validation juridique (règle 7).
- Interface : tutoiement, boutons d'au moins 44 px.

## Points à surveiller

1. **Double clic sur « Course terminée »** : une seule répartition, une seule facture par émetteur (test SQL, Task 1).
2. **Course sans partage** : pas de notification à soi-même, pas de facture de sous-traitance (Task 1).
3. **Le collègue tente de lire la facture du détenteur** : refus par la base (Task 1).
4. **Un chauffeur qui n'est pas celui qui roule tente d'avancer la course** : refus (Task 2).
5. **Annulation par le détenteur d'une course prise** : le collègue est prévenu (Task 1).

---

### Task 1: migration 0007 (notifications de statut, clôture, factures)

**Fichiers :** `packages/db/migrations/0007_suivi_cloture.sql`, `packages/db/tests/0007_suivi_cloture.sql`, `packages/db/README.md`.

**Interfaces :** valeur `ride_status` de `app.notification_kind` ; colonnes `app.documents.title text`, `amount_cents bigint`, `vat_bp integer`, `test_mode boolean` ; `app.close_ride(p_booking_id uuid) RETURNS void` (déclencheur seulement, droits retirés à PUBLIC) ; droits retirés à PUBLIC sur `app.record_booking_settlement`.

- [ ] Test qui échoue (exemple de référence 70 € à 15 % ; notifications ; factures ; idempotence ; lecture limitée ; course sans partage ; client absent ; annulation) → ÉCHEC ; migration ; test vert dans une transaction annulée ; application sur `dev` ; commit « Base : suivi de la course, répartition et factures à la clôture ».

### Task 2: bibliothèque serveur

**Fichiers :** `apps/web/src/lib/rides/progress.ts` (+ test), `apps/web/src/lib/bookings/list.ts` (`assignedToMe`).

**Interfaces :** `NEXT_STEPS: Record<string, RideStep[]>` ; `advanceRide(driverId, bookingId, to: RideStep): Promise<void>` ; `takeRideMyself(driverId, bookingId)` ; `cancelRide(driverId, bookingId)` ; `getRideClosing(driverId, bookingId): Promise<{ documents: RideDocument[]; myEarningsCents: number | null; events: { status: string; at: Date }[] }>` ; `class RideError(reason: "not_allowed" | "not_found")`.

- [ ] Tests qui échouent (étape non permise → refus sans requête ; refus de la base → `RideError("not_allowed")` ; lecture des documents et du gain) → implémentation → vert ; commit « Courses : faire avancer, annuler, lire la clôture ».

### Task 3: bloc « Suivi » sur la fiche de la course

**Fichiers :** `apps/web/src/app/espace/courses/[id]/progress.tsx`, `apps/web/src/app/espace/courses/[id]/progress-actions.ts` (+ test), `apps/web/src/app/espace/courses/[id]/page.tsx`.

- Chauffeur qui roule : un grand bouton pour l'étape suivante ; « Client absent » une fois sur place. Détenteur d'une course non partagée et confirmée : « Je fais la course ». Détenteur : « Annuler la course » (confirmation en deux temps). Historique horodaté des statuts. Course terminée : documents (intitulé, numéro, montant) et « Ton gain » (mode test).
- [ ] Tests des actions qui échouent → implémentation → vert ; `pnpm test`, `typecheck`, `lint`, `next build` ; commit « Courses : suivi et clôture sur la fiche ».
