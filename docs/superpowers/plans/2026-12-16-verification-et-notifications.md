# Vérification des chauffeurs et notifications : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** (1) XCELL valide, suspend ou remet en attente les chauffeurs depuis une page d'administration ; le chauffeur est prévenu. (2) Quand une course est partagée, chaque chauffeur concerné reçoit la notification « Nouvelle course disponible » dans l'appli (et par e-mail si Brevo est configuré) ; le chauffeur qui a partagé est prévenu quand un collègue la prend.

**Architecture :** migration 0004 : table `app.notifications` (RLS : chacun lit et marque lues les siennes), déclencheur sur `app.shares` qui crée les notifications (offre : chauffeurs vérifiés et équipés, hors celui qui partage, ou le collègue visé ; acceptation : le chauffeur qui a partagé ; offre prise, retirée ou expirée : les notifications d'offre deviennent lues), fonctions d'administration `app.is_admin()`, `app.admin_list_drivers()`, `app.admin_set_driver_status()` (réservées à `profiles.role = 'admin'`, journal d'audit, notification au chauffeur). Côté appli : `lib/notifications.ts`, page `/espace/notifications` et cloche avec le nombre de non lues dans un `espace/layout.tsx` ; envoi d'e-mails par l'API Brevo (désactivé sans `BREVO_API_KEY`) après un partage ; page `/admin/chauffeurs` protégée.

**Spec :** plan Relais VTC, sections « Statuts de la course, notifications », « Partage des courses », rôle « Administrateur : valide les chauffeurs (carte VTC, assurance, Kbis) » : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7 ; `CLAUDE.md` (Brevo ou Twilio, validation humaine).

**Branche de départ :** `bloc1-coller-une-demande`.

**Hors de ce plan :** notifications push (appli mobile), SMS, dépôt et contrôle des documents (carte VTC, assurance, Kbis), zone géographique des offres, préférences de notification.

## Contraintes globales

- Un chauffeur ne lit et ne marque lues que ses propres notifications ; aucune insertion par un chauffeur (seuls les déclencheurs et fonctions de la base en créent).
- Texte de l'offre : « {JJ/MM à HH:MM} · {départ} → {arrivée} · pour toi {net} », heure de Paris, net calculé par `app.compute_split(total, 500, commission)`.
- Administration réservée à `profiles.role = 'admin'` ; toute page ou action d'administration appelée par un autre compte répond « introuvable » (404) ; chaque changement de statut est écrit dans `app.audit_logs`.
- E-mails : uniquement si `BREVO_API_KEY` et `NOTIFY_FROM_EMAIL` sont définis ; un échec d'envoi n'empêche jamais le partage ; aucune adresse ni contenu dans les journaux ; lecture des destinataires avec le rôle propriétaire (tâche serveur, pas une requête chauffeur).
- Migration sur la branche Neon `dev` uniquement.

## Points à surveiller

1. **Partage à tout le réseau** : ni celui qui partage, ni un chauffeur non vérifié, ni un chauffeur sans l'option demandée ne reçoit la notification. Test SQL (Task 1).
2. **Offre prise par un autre** : la notification « Nouvelle course disponible » des autres passe en lue, pour ne pas les faire courir pour rien. Test SQL (Task 1).
3. **Brevo en panne ou clé absente** : le partage réussit quand même, sans erreur affichée. Test en Task 3.
4. **Compte non administrateur sur `/admin/chauffeurs`** : 404, et la base refuse les fonctions d'administration. Tests SQL (Task 1) et Task 4.
5. **XCELL suspend un chauffeur qui a des offres ouvertes** : il ne voit plus d'offres et ne peut plus en accepter (règles existantes sur `verified`). Test SQL (Task 1).

---

### Task 1: migration 0004 et test SQL

**Fichiers :** créer `packages/db/migrations/0004_notifications_admin.sql`, `packages/db/tests/0004_notifications_admin.sql` ; modifier `packages/db/README.md`.

- [ ] **Étape 1 : test SQL qui échoue** (même style que 0003) couvrant les cinq points ci-dessus, la lecture limitée aux siennes, le marquage lu, l'admin qui liste et valide un chauffeur (statut, audit, notification « Ta fiche est validée »), et le refus des fonctions d'administration pour un chauffeur.
- [ ] **Étape 2 :** vérifier sur `dev` que `app.notifications` n'existe pas → ÉCHEC attendu.
- [ ] **Étape 3 : écrire la migration.**
- [ ] **Étape 4 :** migration + test dans une transaction annulée → `TESTS_OK` ; appliquer sur `dev` ; vérifier les objets créés et l'absence de données de test.
- [ ] **Étape 5 :** README ; `git commit -m "Base : notifications et validation des chauffeurs"`

### Task 2: notifications dans l'espace chauffeur

**Fichiers :** créer `apps/web/src/lib/notifications.ts` (+ test), `apps/web/src/app/espace/layout.tsx`, `apps/web/src/app/espace/notifications/page.tsx`, `apps/web/src/app/espace/notifications/actions.ts`.

**Interfaces :** `type AppNotification = { id: number; kind: string; title: string; body: string; link: string | null; createdAt: Date; read: boolean }` ; `listNotifications(driverId, limit = 50)`, `unreadCount(driverId)`, `markAllRead(driverId)`, `markRead(driverId, id)`.

- [ ] **Étape 1 : tests qui échouent** (faux `withUser`) : liste convertie et triée par la base ; compteur ; `markAllRead` ne touche que les non lues ; `markRead` avec un identifiant non entier → aucune requête.
- [ ] **Étape 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE ; page (liste, « Tout marquer comme lu », un clic sur une notification la marque lue et ouvre son lien) ; cloche « Notifications (3) » dans la barre de l'espace ; `typecheck`, `lint`, `build` sans variables Neon Auth.
- [ ] **Étape 5 :** `git commit -m "Espace chauffeur : notifications"`

### Task 3: e-mail « Nouvelle course disponible » (Brevo)

**Fichiers :** créer `apps/web/src/lib/email/brevo.ts`, `apps/web/src/lib/email/share-emails.ts` (+ tests) ; modifier `apps/web/src/app/espace/courses/[id]/partager/actions.ts`, `.env.example`.

**Interfaces :** `sendBrevoBatch(messages: { to: { email: string; name: string }; subject: string; text: string; html: string }[], fetchFn?): Promise<void>` (POST `https://api.brevo.com/v3/smtp/email`, en-tête `api-key`, un message par destinataire via `messageVersions`, 100 destinataires au plus par appel) ; `sendNewOfferEmails(shareId: string, deps?): Promise<{ sent: number }>` (destinataires = notifications `new_offer` de ce partage, lus avec `sqlOwner`).

- [ ] **Étape 1 : tests qui échouent** : sans clé → aucun appel, `{ sent: 0 }` ; avec clé → corps Brevo (expéditeur `NOTIFY_FROM_EMAIL`, objet « Nouvelle course disponible », lien vers `/espace/propositions` avec `NEXT_PUBLIC_SITE_URL`) ; erreur HTTP → pas d'exception, journal sans adresse ; l'action de partage réussit même si l'envoi échoue.
- [ ] **Étape 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE, `typecheck`.
- [ ] **Étape 5 :** `git commit -m "Notifications : e-mail Nouvelle course disponible (Brevo)"`

### Task 4: page d'administration des chauffeurs

**Fichiers :** créer `apps/web/src/lib/admin.ts` (+ test), `apps/web/src/app/admin/chauffeurs/page.tsx`, `apps/web/src/app/admin/chauffeurs/actions.ts` ; modifier `apps/web/src/middleware.ts` (matcher `/admin/:path*`), `README.md`.

**Interfaces :** `class NotAdminError` ; `requireAdminId(): Promise<string>` ; `listDriversForAdmin(adminId, status?)` ; `setDriverStatus(adminId, driverId, status, note?)`.

Page : filtres « À vérifier », « Vérifiés », « Suspendus », « Tous » ; une carte par chauffeur (société, nom, e-mail, téléphone, ville, SIRET, date d'inscription, statut) ; boutons « Valider », « Suspendre », « Remettre en attente » selon le statut ; rappel « Vérifie la carte VTC, l'inscription au registre, l'assurance et le Kbis avant de valider. ».

- [ ] **Étape 1 : tests qui échouent** : `requireAdminId` sans session → `NotSignedInError` ; compte non admin → `NotAdminError` ; admin → identifiant ; `setDriverStatus` appelle `app.admin_set_driver_status` avec la note ; statut inconnu → refus sans requête.
- [ ] **Étape 2 → 4 :** ÉCHEC, implémentation, RÉUSSITE ; page et actions (`NotAdminError` → `notFound()`) ; `pnpm test`, `typecheck`, `lint`, `build`.
- [ ] **Étape 5 :** `git commit -m "Administration : validation des chauffeurs"`
