# Entreprises : page publique et ouverture de compte (0099)

- `/vtc-entreprise` : page publique « VTC pour les entreprises à Nantes ». Textes dans `lib/business-content.ts`, chiffres tirés des règles communes. Hors de Google et du plan du site tant que Mehdi ne l'a pas relue (ajouter l'adresse à `APPROVED`, `lib/local-content.ts`).
- Inscription et connexion dédiées : `?espace=entreprise`. Messages au vouvoiement pour les passagers et les entreprises.
- La société donne nom, SIRET (clé contrôlée), contact et téléphone. L'e-mail est celui de la session vérifiée.
- L'administrateur est alerté, ouvre l'annuaire officiel depuis le SIRET, puis accepte ou refuse avec un motif lu par la personne. Une société déjà connue (même SIRET ou même nom) est proposée au rattachement.
- La décision porte sur la version lue : une demande corrigée entre-temps n'est pas validée par erreur.

## Limites
- Aucun e-mail à la société : elle voit la réponse dans son espace.
- La clé du SIRET ne prouve ni que la société existe, ni que la personne y travaille : la vérification reste humaine.
- L'espace entreprise ne s'ouvre pas dans l'appli mobile.
