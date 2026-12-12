# CLAUDE.md — Relais VTC

Règles permanentes pour tout travail sur ce dépôt.

## Le projet
Relais VTC est une appli d'entraide entre chauffeurs VTC indépendants, éditée par XCELL Cars and Services (Nantes). Elle réunit :
- un espace à la marque de chaque chauffeur (page de réservation, clients, agenda synchronisé Google, véhicule, tarifs et options, fiche Google) ;
- le partage de courses entre chauffeurs, avec une commission pour celui qui partage ;
- des partenaires apporteurs non chauffeurs (hôtels, restaurants, agences, tour-opérateurs, guides, secrétariats médicaux, EHPAD, campings, concessionnaires) ;
- les missions des sociétés d'assistance ;
- les courses des plateformes (Booking.com Taxi, Transferz, Welcome Pickups, Transfeero) ;
- la réservation grand public partout en France, attribuée au chauffeur qui arrive le plus vite ;
- la réservation à la voix (dictée, questions orales sur les éléments manquants, récapitulatif à valider à l'écran) ;
- les cartes enregistrées pour les clients réguliers (Stripe uniquement : aucune donnée de carte dans notre base).

Plan : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7
Maquette : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB

## Compétences à utiliser
relais-vtc-projet (règles métier, prioritaires) · vtc-platform-architect · vtc-premium-design · vtc-booking-engine · vtc-dispatch-engine · vtc-marketplace · vtc-enterprise · vtc-seo-geo-france · vtc-security-qa.

## Stack
- Monorepo pnpm : apps/web (Next.js, TypeScript, Tailwind, shadcn/ui), apps/driver (Expo, React Native, Expo Router), packages/shared, packages/db (migrations SQL, source de vérité du schéma ; tests RLS). Drizzle pour les requêtes, types générés depuis la base.
- Neon (projet relais-vtc, id cold-thunder-63524520, région AWS Francfort, PostgreSQL 17, base « relais », branche main) : PostGIS 3.5 et pgcrypto activés. Neon Auth (Better Auth) pour les comptes, RLS sur toutes les tables, Neon Object Storage pour photos et documents, Neon Realtime pour le suivi et les propositions de course (à activer au moment du dispatch, après accord de Mehdi : il active la réplication logique de façon définitive). Tâches planifiées et webhooks : routes API Next.js et Vercel Cron.
- Une branche Neon par aperçu Vercel et par test ; jamais de données réelles copiées dans une branche de test.
- Chaîne de connexion uniquement dans les variables d'environnement (DATABASE_URL, DATABASE_URL_UNPOOLED), jamais en dur.
- Stripe Connect et Stripe Billing ; Google Maps, Google Agenda, Google Business Profile ; Brevo ou Twilio ; Amazon Incentives.
- Tests : Vitest, Playwright, Maestro.
- Surveillance : Sentry, organisation xcell-carsservices (hébergement UE, de.sentry.io). Projets : relais-vtc-web (Next.js) et relais-vtc-chauffeur (React Native). Erreurs, traces et logs activés ensemble. DSN uniquement dans les variables d'environnement (SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN, EXPO_PUBLIC_SENTRY_DSN), jamais en dur. Session Replay seulement avec masquage de tous les textes et champs (données personnelles). Déploiement : Vercel (web), EAS (mobile). CI : GitHub Actions.

## Règles de travail
1. Lire la partie du plan concernée avant de coder.
2. Une fonctionnalité = schéma + RLS + tests + code + mise à jour de la documentation.
3. Prix figés à la réservation, registre financier en double écriture, clés d'idempotence, webhooks vérifiés.
4. Aucune donnée de santé ; géolocalisation limitée à la course.
5. Données fictives seulement en démo, marquées comme telles. Jamais de faux avis, faux prix ou fausses disponibilités.
6. Validation humaine de Mehdi avant : mise en production, migration destructive, remboursement, envoi de campagne, changement de tarifs de zone.
7. Aucun paiement réel avant la validation juridique (voir vtc-security-qa).
8. Ne jamais inventer une clé, un accès ou une connexion : demander.
9. Interface en français simple ; tutoiement côté chauffeur, vouvoiement côté client.

## Premier parcours à livrer
Un chauffeur crée une course, le simulateur donne le prix, il la partage à un collègue, le collègue accepte, paiement en mode test, répartition de l'argent, factures créées, statuts notifiés.
