# Photos du véhicule — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Le chauffeur ajoute jusqu'à 6 photos de son véhicule (réduites dans le navigateur, vérifiées sur le serveur), en retire, choisit la principale ; la photo principale apparaît sur sa page de réservation et dans l'annuaire.

**Architecture:** Stockage Neon (seau privé `vehicle-photos` de la branche dev, clé en lecture-écriture dans les variables Vercel `NEON_STORAGE_*` de l'aperçu). Clés d'objet `vehicles/<chauffeur>/<uuid>.<ext>` rangées dans `vehicles.photo_keys` (RLS « own »). Affichage par adresse signée de courte durée (1 h). Migration 0014 : `public_driver` et `public_directory` renvoient la photo principale.

**Spec:** demande de Mehdi du 17/12 (« Oui vas-y » : stockage des photos, clé, réglages Vercel du site de test). Décisions : 6 photos au plus ; JPEG, PNG ou WebP reconnus à leur contenu (pas au nom) ; 4 Mo au plus après réduction (côté navigateur : 1600 px, JPEG) ; seau privé (une plaque visible n'est pas publiée en accès libre permanent) ; sans stockage configuré, l'écran l'explique et rien ne casse.

## Review Focus
- Fichier renommé en .jpg mais qui n'est pas une image → refus.
- 7e photo, ou deux envois simultanés à 5 photos → jamais plus de 6 (contrôle dans l'UPDATE).
- Suppression d'une clé d'un autre chauffeur → refus sans requête.
- Stockage non configuré (production aujourd'hui) → message clair, pages publiques sans photo.
- Échec d'écriture en base après l'envoi → l'objet est supprimé (pas d'orphelin).

---

### Task 1: Migration 0014 et test SQL
### Task 2: Module stockage et photos (tests)
### Task 3: Écran « Photos du véhicule », affichage public, docs
