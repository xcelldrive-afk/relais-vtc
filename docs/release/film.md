# Le film de Relais VTC

Un quai de Loire à l'aube, une voiture noire, quatre plans. Tout est calculé en 3D avec Blender (Cycles) : aucun lieu, trajet, véhicule ni visage réel. La mention « Film en images de synthèse » reste sous chaque film, et les crédits sont dans les mentions légales.

| Plan | Images | Contenu |
| --- | --- | --- |
| a | 52 | Les phares s'allument, gros plan sur la carrosserie mouillée |
| d | 50 | De face, les phares montent |
| b | 64 | La caméra tourne autour de la voiture lancée sur le quai |
| c | 84 | Vue de dos, la caméra s'élève et découvre le pont, la grue et le lever du soleil |
| e | 1 | Vue aérienne, animée par un zoom lent au montage |

- **Pages** : accueil (a, d, b, c), Nantes (e, c), chauffeur (d, b, a), et un plan par étape dans « Votre course ». Fichiers dans `apps/web/src/film`, une version large et une version téléphone recadrée plan par plan.
- **Lecture** : l'image fixe arrive avec la page, le film la remplace ensuite. Sans son. Bouton pause. Arrêt hors de l'écran. Image seule si la personne réduit les mouvements ou économise ses données.
- **Refaire le film** : `pip install bpy OpenEXR opencv-python`, poser `car.glb` (Car Concept, dépôt glTF-Sample-Assets de Khronos) dans `/home/claude/film/assets`, puis `SPP=8 python3 tools/film/anim.py a b c d`, `RES=1600x900 SPP=40 python3 tools/film/anim.py e` et `python3 tools/film/montage.py`. Environ une heure sur deux processeurs.
- **Voiture** : « Car Concept », par Unity Fan et Khronos Group, licence CC BY 4.0. Logos retirés, peinture et proportions modifiées. Remplacer par la vraie voiture d'un chauffeur demande une vraie prise de vue.
