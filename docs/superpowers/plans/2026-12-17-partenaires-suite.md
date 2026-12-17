# Partenaires (suite) : choix à la création et relevé de commissions — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Choisir le partenaire apporteur dès la création d'une course ; envoyer à chaque partenaire son relevé de commissions du mois (PDF et CSV).

**Architecture:** Aucune migration. `createBooking` accepte `partnerId` (le déclencheur 0011 vérifie et fige la commission). Le rendu PDF générique (sections → pages) est extrait de `documents/pdf.ts` et réutilisé par le relevé.

**Spec:** demande « Continue » de Mehdi du 17/12 ; points restés ouverts de la v1 des partenaires. Décisions : le relevé ne contient aucun nom ni téléphone de client (minimisation : date, référence, montant TTC, taux, commission) ; il porte la mention « Relevé indicatif — ce n'est pas une facture ».

## Global Constraints
- Montants en centimes ; mois au fuseau de Paris ; tutoiement côté chauffeur.
- Le relevé n'est téléchargeable que par le chauffeur qui détient le partenaire.

## Review Focus
- Partenaire d'un autre chauffeur ou désactivé choisi à la création → message clair, aucune course créée.
- Relevé d'un mois sans course → PDF valide « Aucune course terminée ».
- Nom de partenaire avec caractères hors police (emoji, ł) → PDF généré (pdfSafe).
- CSV : formules neutralisées, BOM, « ; ».

---

### Task 1: Partenaire à la création d'une course
**Files:** Modify `apps/web/src/lib/bookings/create-booking.ts` (+ test), `apps/web/src/app/espace/courses/nouvelle/{page.tsx,new-ride-form.tsx,actions.ts}`
- [ ] Tests : `partnerId` transmis dans l'INSERT ; absent → null ; refus 42501 « Partenaire » → `BookingInputError("partner")` ; `partnerId` mal formé → `BookingInputError("partner")` sans écriture.
- [ ] Rouge, vert ; sélecteur « Apportée par » (partenaires actifs) dans le formulaire ; commit.

### Task 2: Relevé de commissions
**Files:** Create `apps/web/src/lib/documents/render.ts`, `apps/web/src/lib/partners-statement.ts` (+ test), `apps/web/src/app/espace/partenaires/[id]/releve/route.ts` (+ test) ; Modify `apps/web/src/lib/documents/pdf.ts`, `apps/web/src/app/espace/partenaires/[id]/page.tsx`, `README.md`
**Interfaces:** `renderSectionsPdf(sections, meta): Promise<PDFDocument>` ; `statementLayout(s: StatementData): Section[]` ; `buildStatementPdf(s): Promise<Uint8Array>` ; `statementCsv(s): string`.
- [ ] Tests : sections (titre, période, lignes, total, mention), mois vide, CSV ; route 401 / 404 / PDF / CSV.
- [ ] Rouge, vert ; boutons sur la fiche partenaire ; suite, build ; commit et push.
