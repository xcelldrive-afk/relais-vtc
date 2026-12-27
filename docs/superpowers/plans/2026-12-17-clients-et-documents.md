# Mes clients et Mes documents — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner au chauffeur son fichier clients (liste, recherche, fiche modifiable, historique des courses) et ses documents du mois (factures émises et reçues, totaux HT/TVA/TTC, export CSV pour le comptable).

**Architecture:** Aucune migration : `app.clients` est déjà en lecture/écriture pour son propriétaire (politique `own`), `app.documents` est lisible selon `read_related` (0007). Deux modules serveur (`lib/clients.ts`, `lib/documents/list.ts`) sous `withUser`, une fonction pure de CSV, des pages Next sous `/espace`.

**Tech Stack:** Next.js 15 (App Router, server actions), Vitest, faux `withUser` (`test-utils/fake-db`), `@relais/shared` (`splitTtc`, `formatEuros`).

**Spec:** CLAUDE.md (« espace à la marque de chaque chauffeur… clients ») et compétence relais-vtc-projet (« fichier clients »). Décisions prises au nom de Mehdi (raisonnement continu) : pas de suppression de client (il reste lié à ses courses et factures) ; l'export est un CSV séparé par « ; » avec virgule décimale et BOM, lisible tel quel dans Excel.

## Global Constraints

- Tutoiement côté chauffeur ; boutons d'au moins 44 px ; pas d'emoji.
- Données d'un client jamais visibles d'un collègue (RLS `own`) ; aucune donnée de santé (le champ notes l'indique).
- Montants en centimes ; HT/TVA depuis le TTC avec `splitTtc`.
- Mois au fuseau Europe/Paris.

## Review Focus

- Paramètre `mois` absent, mal formé ou futur → mois en cours, jamais d'erreur 500.
- Identifiant de client mal formé ou d'un autre chauffeur → 404 (aucune requête si mal formé).
- Texte de recherche avec `%` ou `_` → traité comme du texte (échappé dans le ILIKE).
- Champ CSV contenant `;`, `"` ou un saut de ligne → entre guillemets ; une valeur commençant par `=`, `+`, `-`, `@` → préfixée d'une apostrophe (injection de formule).
- Facture de sous-traitance reçue : comptée à part, jamais additionnée au chiffre d'affaires émis.

---

### Task 1: Fichier clients (module)

**Files:**
- Create: `apps/web/src/lib/clients.ts`
- Test: `apps/web/src/lib/clients.test.ts`

**Interfaces:**
- Produces:
  - `parseClient(input: Partial<Record<"fullName"|"phone"|"email"|"company"|"notes", string>>): ClientInput` ; lève `ClientInputError(field: "fullName"|"phone"|"email"|"notes")`.
  - `listClients(driverId: string, search?: string): Promise<ClientSummary[]>` — `{ id, fullName, phone, email, company, rides, lastRideAt: Date|null }`, tri par dernière course puis nom, 200 au plus.
  - `getClient(driverId: string, clientId: string): Promise<ClientDetail|null>` — `ClientSummary & { notes, rides: { id, reference, pickupAt, pickupAddress, dropoffAddress, status, totalCents }[] }`.
  - `updateClient(driverId: string, clientId: string, input): Promise<boolean>` (false si introuvable).

- [ ] Tests : nom 2 à 120 caractères ; téléphone nettoyé (espaces, points) et 6 à 20 caractères `+0-9` ; e-mail simple ; notes 1000 max ; champs vides → null ; recherche échappe `%`/`_` ; id mal formé → null sans requête ; update renvoie false si aucune ligne.
- [ ] Les voir échouer, implémenter, les voir passer. Commit.

### Task 2: Pages « Mes clients »

**Files:**
- Create: `apps/web/src/app/espace/clients/page.tsx`, `apps/web/src/app/espace/clients/[id]/page.tsx`, `apps/web/src/app/espace/clients/[id]/client-form.tsx`, `apps/web/src/app/espace/clients/[id]/actions.ts`
- Modify: `apps/web/src/app/espace/page.tsx` (lien « Mes clients »)

- [ ] Liste avec champ de recherche (GET `?q=`), lien vers la fiche, liens d'appel `tel:`.
- [ ] Fiche : formulaire (nom, téléphone, e-mail, société, notes « pas de donnée de santé »), historique des courses avec lien vers chaque course.
- [ ] typecheck + lint. Commit.

### Task 3: Documents du mois (module)

**Files:**
- Create: `apps/web/src/lib/documents/list.ts`
- Test: `apps/web/src/lib/documents/list.test.ts`

**Interfaces:**
- Produces:
  - `parseMonth(v: string|undefined, now?: Date): string` → `"AAAA-MM"` (mois en cours si invalide ou futur).
  - `shiftMonth(month: string, delta: number): string`.
  - `listMonthDocuments(driverId: string, month: string): Promise<MonthDocuments>` — `{ issued: DocumentRow[], received: DocumentRow[], totals: { htCents, vatCents, ttcCents }, receivedTotals: {…} }` ; `DocumentRow = { id, kind, title, number, issuedAt, recipient, issuer, bookingId, bookingReference, ttcCents|null, htCents|null, vatCents|null, vatBp|null, testMode }`. Totaux sur les factures seulement.
  - `documentsCsv(month: MonthDocuments): string`.

- [ ] Tests : `parseMonth` (vide, « 2026-13 », futur, valide) ; requête bornée sur Europe/Paris avec le 1er du mois ; tri émis/reçus ; totaux ; CSV (BOM, en-tête, `;`, virgule décimale, guillemets, apostrophe devant `=`).
- [ ] Échec, implémentation, succès. Commit.

### Task 4: Page « Mes documents » et export

**Files:**
- Create: `apps/web/src/app/espace/documents/page.tsx`, `apps/web/src/app/espace/documents/export/route.ts`
- Modify: `apps/web/src/app/espace/page.tsx` (lien), `README.md`

- [ ] Navigation mois précédent / suivant, totaux du mois, liste des documents émis et reçus avec lien PDF et lien vers la course, bouton « Exporter pour mon comptable (CSV) ».
- [ ] Route GET : `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="relais-vtc-documents-AAAA-MM.csv"`, `Cache-Control: no-store`.
- [ ] Suite complète, typecheck, lint, build. Commit et push.
