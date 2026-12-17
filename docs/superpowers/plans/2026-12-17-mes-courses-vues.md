# Mes courses : à venir, à traiter, passées — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** « Mes courses » propose trois vues — à venir, à traiter (demandes à confirmer et devis en attente), passées (historique paginé) — et une recherche par référence, client ou adresse ; « À traiter » de l'accueil y mène directement.

**Architecture:** Aucune migration. Une fonction `listBookingsView(driverId, { view, q, page }, now)` sous RLS, même conversion que `listUpcomingBookings` (`toSummary`, montant net du collègue).

**Spec:** demande « Continue » du 17/12 ; point resté ouvert (« À traiter » sans filtre). Décisions : 30 courses par page dans l'historique ; « passées » = heure de prise en charge passée, annulées comprises (avec leur statut) ; la recherche porte sur la référence, le nom du client (détenteur seulement, RLS) et les adresses.

## Review Focus
- `vue` inconnue → « à venir » ; `page` négative, nulle ou non numérique → 1.
- Recherche avec `%` ou `_` → texte, pas joker.
- Collègue : pas de nom de client, montant net.
- « À traiter » : seulement les courses du détenteur, à venir, au statut demande ou devis.

---

### Task 1: Vues et recherche
**Files:** Modify `apps/web/src/lib/bookings/list.ts` (+ test), `apps/web/src/app/espace/courses/page.tsx`, `apps/web/src/app/espace/page.tsx` (liens « À traiter »), `README.md`
**Interfaces:** `parseView(v): "a-venir" | "a-traiter" | "passees"`, `parsePage(v): number`, `listBookingsView(driverId, opts, now?) → { items: BookingSummary[]; hasMore: boolean }`.
- [ ] Tests, rouge, vert ; page avec onglets, recherche, pagination ; suite, build ; commit et push.
