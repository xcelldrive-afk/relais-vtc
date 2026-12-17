# Suivi de la course par le client — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chaque course a un lien privé de suivi (`/suivi/<jeton>`) : le client voit l'état de sa course, l'heure, les adresses, le prix, son chauffeur (nom, téléphone, véhicule ; plaque quand la course approche) et peut annuler en ligne jusqu'à 2 h avant. Le lien part dans les messages « Course confirmée » et « En route », et s'affiche après une demande en ligne.

**Architecture:** Migration 0015 : `bookings.tracking_token` (24 caractères aléatoires, rempli pour toutes les courses, non modifiable), `app.public_tracking(token)` et `app.public_cancel_by_client(token)` (serveur seulement), `on_ride_status` dit « Le client a annulé » au collègue quand c'est le client, « suivi » ajouté aux liens réservés. Web : `lib/tracking.ts`, page `/suivi/[jeton]` (non indexée), messages avec `{suivi}`.

**Spec:** demande « Continue » du 17/12 (appli professionnelle complète). Décisions : jeton gardé en clair (le chauffeur doit pouvoir renvoyer le même lien ; il ne donne accès qu'à cette course, sans le téléphone du client) ; annulation en ligne gratuite jusqu'à 2 h avant la prise en charge, ensuite « appelez votre chauffeur » ; plaque affichée seulement à partir de « acceptée ».

## Review Focus
- Jeton mal formé ou inconnu → 404 identique.
- Annulation à moins de 2 h, ou course en route, terminée, déjà annulée → refus clair, rien ne change.
- Course partagée annulée par le client : l'offre ouverte est retirée ; le collègue lit « Le client a annulé ».
- Page de suivi : jamais le téléphone ni l'e-mail du client, ni la commission.

---

### Task 1: Migration 0015 et test SQL
### Task 2: Module, page de suivi, messages, page « Demande envoyée », docs
