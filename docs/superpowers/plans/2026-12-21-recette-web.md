# Recette web Implementation Plan

> **For agentic workers:** use superpowers:executing-plans.

**Goal:** Détecter un build pilote qui ne démarre pas, une page introuvable ou une route privée exposée.
**Architecture:** Script Node local ; démarre le build Next compilé ; ne fait que des GET anonymes sur loopback.
**Tech stack:** Node, Next.js, GitHub Actions.
**Spec:** docs/superpowers/specs/2026-12-21-recette-web.md

## Review focus
Mauvaise version, disparition de noindex, exception serveur, route privée qui répond 200, redirection externe.

- [x] Écrire les tests Node du vérificateur de réponses.
- [x] Implémenter le contrôle des pages et des redirections, avec délai maximal.
- [x] Relier la commande à la CI pilote et documenter la recette complémentaire.
- [x] Exécuter les tests, le build et la commande de recette locale.
