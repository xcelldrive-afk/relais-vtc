# Vérifier la préversion Relais VTC avant de la partager

1. Dans Vercel, ouvrir Deployments → Create Deployment et choisir la branche `release/pilote-chauffeurs-v1` avec la cible **Preview** uniquement. Ne pas redéployer un aperçu de `ux/pilote-interface-devis` : ses réglages de base ne sont pas ceux du pilote, même si du code identique a été déployé.
2. Après le build, vérifier la branche source et la cible dans les détails du déploiement, puis uniquement l’URL provenant de cette fiche. Ne modifier ni la production ni la protection de l’aperçu.
3. Vérifier la connexion et une demande de réservation fictive, sans données client, sans paiement ni message externe. Une relance du formulaire avec la même demande doit conserver la même référence. Ne partager l’aperçu qu’après ce contrôle.
