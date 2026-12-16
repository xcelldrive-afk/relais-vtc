# Relais VTC

Appli d'entraide entre chauffeurs VTC indépendants, éditée par XCELL Cars and Services (Nantes).

- Plan : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7
- Maquette : https://claude.ai/artifact/JRt4w4hwaCrGvkiNaEJPHB
- Règles de travail : [CLAUDE.md](CLAUDE.md)

## Structure

```
apps/web        site, portails et administration (Next.js) — à venir
apps/driver     appli chauffeur (Expo) — à venir
packages/shared règles partagées (répartition de l'argent, tarifs)
packages/db     schéma Neon, migrations SQL, tests RLS
```

## Démarrer

```
pnpm install
pnpm test
```

Copier `.env.example` en `.env.local`. Aucune clé réelle dans le dépôt.

## Espace chauffeur

- `/inscription` : compte (e-mail, mot de passe), puis `/inscription/code` (code reçu par e-mail).
- `/bienvenue` : fiche du chauffeur (société, ville, téléphone).
- `/connexion` et `/espace` (réservé aux chauffeurs connectés).
- Variables : `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (voir `packages/db/README.md`).
