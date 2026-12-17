---
name: relais-design-motion
description: Concevoir, animer ou relire une interface de Relais VTC, web ou Expo, en conservant la charte du projet.
---

1. Lire CLAUDE.md et les styles/composants existants. Partir de la maquette approuvée et des jetons du dépôt ; ne pas redessiner toute l'application.
2. Travailler d'abord sur mobile : prise de réservation sans friction, prix et capacité lisibles, accès direct au statut et à l'action suivante. Dessiner les états vide, chargement, erreur, hors ligne et succès ; conserver la saisie lors d'une erreur récupérable.
3. Utiliser Frontend Design pour explorer dans le cadre de la marque ; Figma seulement si un fichier officiel est connecté. Assets originaux ou licenciés, photos de véhicules réelles utilisées avec autorisation et alternatives textuelles lorsqu'utiles.
4. CSS pour retours simples, durée de départ 120 à 240 ms, principalement opacity et transform. Motion sur le web et Reanimated côté Expo uniquement si un besoin justifié dépasse CSS/les primitives existantes. Pas de vidéo hero en lecture automatique, de parallaxe sur le formulaire, ni d'animation qui bloque un bouton ou transmet seule une information.
5. Respecter prefers-reduced-motion et le réglage natif ; valider contraste WCAG AA, clavier, focus, tailles tactiles et lecteur d'écran sur les tâches importantes.
6. Livrer captures avant/après à 390 et 1440 px, vérifier 320 px sans débordement ; démontrer un parcours avec mouvement normal et réduit. Ne pas traiter les tests web comme des tests natifs.
