# Majorations : nuit, dimanches et jours fériés (0112)

- **Mes tarifs → Majorations** : un pourcentage la nuit, avec sa plage horaire (20 h à 7 h au départ), et un pourcentage les dimanches et les 11 jours fériés nationaux. De 0 à 100 %. Rien par défaut : aucun prix ne change tant que le chauffeur n'a rien réglé.
- L'heure de prise en charge compte, en heure de Paris. L'heure de fin de nuit n'est pas majorée.
- Le dimanche ou un jour férié, seule sa majoration compte, même la nuit et même si celle de nuit est plus élevée (décidé par Mehdi le 27/12/2026). Si le chauffeur n'a pas réglé de majoration du dimanche, celle de nuit s'applique tous les jours. La course est majorée, tarif minimum compris ; pas les options.
- Même calcul partout (`quote`, `packages/shared/src/surcharge.ts`) : course créée par le chauffeur, demande du client, comparaison, changement de chauffeur. Une ligne « Majoration » figure dans le détail et dans `price_versions`.
- Le prix d'une course déjà créée reste figé, même si son heure change ensuite.
- La page du chauffeur annonce ses majorations. Les tableaux de prix des pages locales montrent le prix de jour, et le disent dès qu'un chauffeur de la ville majore.
- Le simulateur public ne demande pas l'heure : il n'applique pas de majoration.

Règles à confirmer par Mehdi : options non majorées, plafond de 100 %.
