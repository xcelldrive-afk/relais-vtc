# Préparer la nouvelle Preview Relais VTC (0078–0079)

## Périmètre
Deux changements de schéma restent à préparer après la version 0077 :
- **0078** : demandes de modification et d'annulation, sans changer l'état de la course, les prix, le règlement ou l'attribution.
- **0079** : supervision du dispatch en lecture seule, sans dispatch automatique.

Le code du pilote est plus récent que la Preview actuellement publiée. Un commit intégré à la branche pilote ne signifie pas que cette version est accessible en ligne. Le préparateur est volontairement sans connexion réseau ni mode d'application définitive ; aucune migration distante ni publication n'est effectuée par le build.

## Recette hors ligne
```sh
node --test apps/web/scripts/prepare-pilot-0078-0079.test.mjs
# Dépendance de recette locale uniquement, dans un répertoire temporaire :
npm install --prefix /tmp/relais-rehearsal --no-save --ignore-scripts --no-audit @electric-sql/pglite@0.6.4
node apps/web/scripts/rehearse-pilot-0078-0079.pglite.mjs /tmp/relais-rehearsal/node_modules/@electric-sql/pglite
pnpm -r test
pnpm --filter @relais/web pilot:check
pnpm -r typecheck
```

Le manifeste fixe les deux noms et empreintes SHA-256. Le préparateur contrôle la baseline à 0077, les objets absents/présents/partiels, les droits RLS et fonctions, les index valides, le verrou transactionnel, l'obligation de paiement désactivée et les empreintes des données historiques. Il n'imprime aucun contenu de ligne. Une répétition exécute les deux migrations dans une transaction qui est systématiquement annulée. Un état partiel, des droits inattendus, une interruption ou une empreinte modifiée bloque le lot. Un rollback incertain impose une vérification avant toute reprise. Un catalogue complet ne prouve pas à lui seul l'historique exact des fichiers appliqués.

Le harnais PGlite utilise une base jetable, des données fictives et des fonctions géographiques simulées. Il teste la répétition annulée, les refus et les deux scénarios SQL complets (isolation des passagers et chauffeurs, demande idempotente, lecture admin seulement). Le test web contrôle les pages publiques non indexables et les accès anonymes aux parcours privés, y compris les raccourcis chauffeur et admin. Aucun de ces contrôles n'est une preuve de connexion réelle à l'application en ligne.

## Après autorisation spécifique de la mise à jour
1. Vérifier la branche et le commit exact de la release pilote, puis confirmer l'isolation **Preview** et la destination Neon avec le validateur existant `validatePreparedTarget`. Ne pas accepter de destination différente, de base principale, ni de clé de service en mode réel. Vérifier l'état réel du catalogue 0077 et des deux migrations.
2. Préparer séparément l'exécution autorisée : répéter avec les mêmes empreintes et contrôles, en annulant la transaction ; vérifier ensuite que rien n'a changé. Si le propriétaire a autorisé l'application, exécuter les deux migrations exactes de façon atomique avec les mêmes contrôles avant validation. Si une réponse de migration ou de COMMIT est incertaine, arrêter : inspecter les objets, droits et données, sans relancer à l'aveugle. Le script de répétition ne peut pas valider une transaction.
3. Vérifier la conservation des profils, clients, chauffeurs, véhicules, courses, historiques, notifications, prix, documents, rattachements et écritures de test. L'option de paiement obligatoire doit rester désactivée. Ne pas supprimer de compte, de course ou de données de test existantes.
4. Créer uniquement un déploiement **Preview protégé** du commit exact approuvé. Vérifier la cible, la branche, le SHA, l'état READY, les réglages de base isolée et le noindex ; conserver la protection Vercel. Ne rien modifier sur la production ni la branche principale. Les anciennes URLs peuvent encore servir un ancien commit ; ne transmettre que les liens vérifiés. Si la Preview échoue, ne pas promouvoir, ne pas inverser le schéma automatiquement.
5. Avec des comptes de test autorisés (sans clients réels), vérifier séparément :
   - inscription chauffeur, code e-mail de connexion réellement reçu, espace chauffeur, séparation des comptes, et accès admin refusé à un autre rôle ;
   - invitation passager, accès au compte, rattachement, installation facultative PWA, demande fictive, référence et absence de doublon ;
   - historique, choix du chauffeur, demandes de changement/annulation, accusé de lecture, devis, partage, suivi, revenu de test, vérifications admin ;
   - réactions aux erreurs, affichage iPhone/Android/ordinateur, clavier, réduction du mouvement, et absence de notification externe.
6. Maintenir les intégrations non configurées hors service. Vérifier les clés et consentements de chacune séparément : Google Routes/Places (repli IGN), Brevo et lien magique, Stripe sandbox, FlightByte/AirLabs, clé SNCF complète si disponible. Le connecteur SNCF Open Data sans clé est déjà disponible sur l'ancienne Preview ; il ne garantit pas tous les trains ni toutes les dates. Ne jamais activer de paiement réel, abonnement, e-mails/SMS réels ou notifications automatiques dans cette mise à jour.

**Conditions de sortie :** version Preview protégée et base isolée confirmées, contrôles d'accès et de données réussis, session de test réellement vérifiée ou limitation signalée clairement. La production ne fait pas partie de cette opération.
