# Agenda et « Nouvelle course pour ce client » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Depuis la fiche d'un client, créer une course avec ce client déjà choisi ; voir ses courses semaine par semaine, avec une alerte quand deux courses se suivent de trop près.

**Architecture:** Aucune migration. `createBooking` accepte déjà `client: { id }`. Le formulaire reçoit un client initial lu sous RLS. L'agenda lit les courses du chauffeur (détenues ou roulées) entre deux bornes au fuseau de Paris, avec la durée figée du trajet (`price_versions.duration_s`).

**Tech Stack:** Next.js 15, Vitest, faux `withUser`.

**Spec:** demande de Mehdi du 17/12 (« Oui vas y » à la proposition : bouton « Nouvelle course pour ce client », puis agenda jour par jour). Décisions prises pour lui : vue par semaine du lundi au dimanche ; marge de sécurité de 15 min entre la fin estimée d'une course et la prise en charge suivante ; durée inconnue → 45 min supposées, signalées comme estimées.

## Global Constraints

- Tutoiement ; boutons d'au moins 44 px ; pas d'emoji ; fuseau Europe/Paris.
- Un collègue qui roule voit la course, jamais le client du détenteur (déjà garanti par RLS et `listUpcomingBookings`).

## Review Focus

- `?client=` mal formé ou d'un autre chauffeur → formulaire normal, sans erreur.
- `?semaine=` absent, mal formé ou pas un lundi → semaine contenant la date (lundi), sinon semaine en cours.
- Changement d'heure (29/03, 25/10) : les jours de la semaine restent justes.
- Courses annulées : absentes de l'agenda et des alertes.
- Course partagée vue par le collègue : montant net, pas le prix client.

---

### Task 1: Nouvelle course pour ce client

**Files:**
- Modify: `apps/web/src/lib/clients.ts` (+ `getClientRef(driverId, id): Promise<{ id; fullName; rideCount } | null>`), `apps/web/src/lib/clients.test.ts`
- Modify: `apps/web/src/app/espace/courses/nouvelle/page.tsx`, `new-ride-form.tsx` (prop `initialClient?: MatchedClient`)
- Modify: `apps/web/src/app/espace/clients/[id]/page.tsx` (bouton)

- [ ] Tests `getClientRef` : id mal formé → null sans requête ; aucune ligne → null ; ligne → objet.
- [ ] Échec, implémentation, succès ; typecheck ; commit.

### Task 2: Agenda de la semaine

**Files:**
- Create: `apps/web/src/lib/bookings/agenda.ts`, `apps/web/src/lib/bookings/agenda.test.ts`, `apps/web/src/app/espace/agenda/page.tsx`
- Modify: `apps/web/src/app/espace/page.tsx` (lien « Mon agenda »), `README.md`

**Interfaces:**
- `parseWeek(v: string|undefined, now?: Date): string` → lundi « AAAA-MM-JJ ».
- `weekDays(monday: string): string[]` (7 dates « AAAA-MM-JJ »).
- `listWeekRides(driverId, monday): Promise<AgendaRide[]>` — `AgendaRide = BookingSummary & { durationS: number|null }`.
- `flagTight(rides, marginMin = 15, defaultMin = 45): Set<string>` — ids des courses qui commencent avant la fin estimée de la précédente + marge.

- [ ] Tests : `parseWeek` (vide, invalide, mercredi → lundi, dimanche → lundi précédent), `weekDays` au passage à l'heure d'été, requête bornée Europe/Paris et sans annulées, montant net du collègue, `flagTight` (serré, juste assez, durée inconnue).
- [ ] Échec, implémentation, succès ; page ; suite, build ; commit et push.
