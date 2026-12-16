# Documents en PDF : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche.

**Objectif :** chaque chauffeur renseigne ses informations de facturation (adresse, régime de TVA, numéro de TVA, numéro d'inscription au registre VTC, immatriculation) ; chaque document d'une course (facture, bon de réservation, bon de commande) se télécharge en PDF, avec les mentions obligatoires et, pour les factures, le fichier Factur-X (XML) joint.

**Architecture :** migration 0008 (colonnes de facturation des chauffeurs et des véhicules ; TVA de la facture selon le régime de l'émetteur ; `app.document_pdf_data(doc_id)` qui ne renvoie les données qu'à qui peut lire le document). `packages/shared` : calcul HT/TVA depuis le TTC et XML Factur-X (profil MINIMUM). `apps/web` : rendu PDF avec pdf-lib, route `/espace/documents/[id]/pdf`, page `/espace/facturation`, liens « PDF » sur la fiche.

**Spec :** plan Relais VTC (facturation, réservation préalable, paragraphe sur la facture électronique) ; `CLAUDE.md` (règles 4, 5, 7) ; compétence vtc-booking-engine (documents automatiques, numérotation continue).

**Hors de ce plan :** conformité PDF/A-3 certifiée (polices intégrées, profil de couleurs, validation par un outil officiel) ; plateforme agréée de facturation électronique ; envoi des PDF par e-mail.

## Contraintes globales

- Aucune mention inventée : une information de facturation manquante s'affiche « à compléter » sur le PDF, qui porte aussi « MODE TEST — sans valeur comptable » tant que `test_mode`.
- Régime de TVA : franchise → « TVA non applicable, art. 293 B du CGI » et taux 0 ; assujetti → 10 % (transport de personnes) ; inconnu → la facture garde un taux vide et le PDF affiche « régime de TVA à compléter ».
- HT = arrondi(TTC × 10000 / (10000 + taux)) ; TVA = TTC − HT.
- Un chauffeur ne télécharge que les documents qu'il peut lire (règle de la migration 0007) ; le collègue ne télécharge jamais la facture du détenteur.
- Données personnelles minimales : nom du client et trajet ; aucun téléphone ni e-mail sur les documents.

## Points à surveiller

1. **Document d'un autre chauffeur demandé par son identifiant** : 404 (Task 1 et Task 3).
2. **Caractères spéciaux dans un nom ou une adresse** (« & », « < », accents) : XML échappé, PDF lisible (Task 2 et Task 3).
3. **Informations de facturation incomplètes** : PDF quand même, avec « à compléter » (Task 3).
4. **Régime de TVA changé après coup** : une facture déjà émise garde son taux (Task 1).
5. **SIRET ou numéro de TVA mal saisis** : refus clair dans le formulaire (Task 4).

---

### Task 1: migration 0008

**Fichiers :** `packages/db/migrations/0008_facturation.sql`, `packages/db/tests/0008_facturation.sql`, `packages/db/README.md`.

**Interfaces :** `app.drivers.billing_address text`, `vat_regime text` (`franchise` | `assujetti`), `vat_number text`, `vtc_registry text` ; `app.vehicles.plate text` ; droits de mise à jour à `app_user` sur ces colonnes ; `app.close_ride` : `vat_bp` selon le régime de l'émetteur ; `app.document_pdf_data(p_document_id uuid)` → émetteur (société, adresse, SIRET, régime, numéro de TVA, registre VTC), document (type, intitulé, numéro, date, montant, taux, mode test, destinataire), course (référence, départ, arrivée, date de prise en charge, passagers, date de réservation), véhicule du chauffeur qui roule (marque, modèle, immatriculation).

- [ ] Test qui échoue → migration → test vert (transaction annulée) → application sur `dev` → commit « Base : informations de facturation et données des documents ».

### Task 2: calculs et Factur-X

**Fichiers :** `packages/shared/src/invoice.ts` (+ test), export dans `index.ts`.

**Interfaces :** `splitTtc(ttcCents: number, vatBp: number | null): { htCents: number; vatCents: number }` ; `facturXMinimum(input: { number: string; issuedAt: Date; sellerName: string; sellerSiret: string | null; sellerVat: string | null; buyerName: string; htCents: number; vatCents: number; ttcCents: number }): string`.

- [ ] Tests qui échouent (70 € à 10 % → 63,64 € + 6,36 € ; franchise → TVA 0 ; XML échappé ; montants « 63.64 » ; date AAAAMMJJ ; profil `urn:factur-x.eu:1p0:minimum`) → implémentation → vert → commit « Factures : calcul HT/TVA et XML Factur-X ».

### Task 3: PDF et téléchargement

**Fichiers :** `apps/web/src/lib/documents/pdf.ts` (+ test), `apps/web/src/lib/documents/data.ts` (+ test), `apps/web/src/app/espace/documents/[id]/pdf/route.ts` (+ test). Dépendance : `pdf-lib`.

- [ ] Tests qui échouent (PDF valide qui commence par `%PDF` ; facture avec pièce jointe `factur-x.xml` ; bon sans pièce jointe ; route : pas connecté → 401, document invisible → 404, sinon `application/pdf` avec le nom `<numéro>.pdf`) → implémentation → vert → commit « Documents : PDF des factures et des bons ».

### Task 4: informations de facturation et liens

**Fichiers :** `apps/web/src/lib/drivers/billing.ts` (+ test), `apps/web/src/app/espace/facturation/page.tsx`, `actions.ts` (+ test), fiche de la course (liens « PDF »), page d'accueil de l'espace (lien).

- [ ] Tests qui échouent (SIRET de 14 chiffres, numéro de TVA FR + 11 caractères, régime obligatoire, enregistrement sous la session) → implémentation → vert ; `pnpm test`, `typecheck`, `lint`, `next build` → commit « Facturation : informations du chauffeur et PDF sur la fiche ».
