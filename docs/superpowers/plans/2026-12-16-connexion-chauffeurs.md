# Connexion des chauffeurs : plan d'implémentation

> **Pour les agents :** sous-compétence OBLIGATOIRE : superpowers:subagent-driven-development ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** un chauffeur crée son compte (e-mail et mot de passe), confirme son e-mail par un code, complète sa fiche (société, ville, téléphone) et arrive dans son espace. Le serveur sait qui il est pour chaque requête, ce qui débloque la Task 6 du plan « coller une demande ».

**Architecture :** Neon Auth (Managed Better Auth), déjà activé sur la branche Neon `dev` (`br-broad-water-bgn70qae`), avec le SDK `@neon/auth` côté Next.js : une instance serveur créée à la demande (`apps/web/src/lib/neon-auth.ts`), la route proxy `/api/auth/[...path]`, un `middleware.ts` qui protège l'espace (Next.js 15.5 : `middleware.ts`, pas `proxy.ts`). L'identifiant Neon Auth (`neon_auth.user.id`, un uuid) est l'identifiant de `app.profiles` et `app.drivers`. La fiche chauffeur est créée par le chauffeur lui-même sous `withUser` : les règles RLS existantes l'obligent à démarrer en `pending` et en formule `essentiel`. Une fonction `requireDriverId()` sert à toutes les routes chauffeur.

**Stack :** Next.js 15.5 (App Router, server actions), `@neon/auth`, zod 4, Vitest 2, Neon (`withUser`, RLS).

**Spec :** plan Relais VTC (section « L'espace de chaque chauffeur » et « Construction ») : https://claude.ai/artifact/PJPTjNgXWhptdQTxFznnr7 ; règles du dépôt, `CLAUDE.md` (Neon Auth, RLS, tutoiement côté chauffeur). Documentation Neon Auth Next.js : https://neon.com/docs/auth/quick-start/nextjs-api-only et https://neon.com/docs/auth/reference/nextjs-server.

**Branche de départ :** `bloc1-coller-une-demande`.

**Hors de ce plan :** connexion avec Google, mot de passe oublié, connexion de l'appli Expo (jeton JWT), vérification des documents du chauffeur par XCELL, domaine de production dans Neon Auth.

## Contraintes globales

- Aucun secret dans le dépôt : `NEON_AUTH_BASE_URL` et `NEON_AUTH_COOKIE_SECRET` (32 caractères au moins) en variables d'environnement, ajoutées vides dans `.env.example`.
- Aucune modification de la branche Neon `main`. Les réglages Neon Auth ne changent que sur `dev`.
- Un chauffeur qui crée sa fiche démarre toujours en `status = 'pending'` et `plan = 'essentiel'` (déjà imposé par la RLS `self_insert`).
- Textes au tutoiement, français simple. Boutons et champs d'au moins 44 px. Couleurs et polices du thème existant (`globals.css`).
- Le mot de passe et le code ne sont jamais journalisés.
- Interfaces consommées par l'autre plan : `requireDriverId(): Promise<string>`, `NotSignedInError`, `NoDriverProfileError` (voir Task 2).

## Points à surveiller

1. **Compte créé mais fiche non remplie** (le chauffeur ferme l'onglet après le code). À la connexion suivante, il est renvoyé vers « Complète ta fiche », jamais bloqué. Test en Task 2 (`NoDriverProfileError`) et Task 4 (redirection).
2. **Deux sociétés au même nom** (« VTC Nantes »). Le lien public devient `vtc-nantes-2`, sans erreur pour le chauffeur. Test en Task 3.
3. **E-mail déjà utilisé, mauvais mot de passe, code faux ou expiré.** Un message clair en français, jamais le code d'erreur brut. Test en Task 4 (`authErrorMessage`).
4. **Session expirée pendant une action** (formulaire ouvert longtemps). La server action renvoie vers `/connexion` au lieu d'une erreur 500. Test en Task 4.
5. **Double envoi du formulaire de fiche** (double clic). La seconde tentative ne crée pas de doublon et mène à l'espace. Test en Task 3.

---

### Task 1: lien public à partir du nom de la société (`slugify`)

**Fichiers :**
- Créer : `packages/shared/src/slug.ts`
- Modifier : `packages/shared/src/index.ts`
- Test : `packages/shared/src/slug.test.ts`

**Interfaces :**
- Produit : `slugify(name: string, n?: number): string` ; résultat conforme à `^[a-z0-9]+(-[a-z0-9]+)*$` (contrainte de `app.drivers.slug`), 40 caractères au plus avant le suffixe ; `n` ≥ 2 ajoute `-n`.

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
it("accents, espaces et majuscules", () => expect(slugify("Goloire Cab Énergie")).toBe("goloire-cab-energie"));
it("ponctuation et apostrophes", () => expect(slugify("L'Étoile & Co. VTC !")).toBe("l-etoile-co-vtc"));
it("suffixe en cas de doublon", () => expect(slugify("VTC Nantes", 2)).toBe("vtc-nantes-2"));
it("nom sans lettre ni chiffre", () => expect(slugify("***")).toBe("chauffeur"));
it("coupe à 40 caractères sans tiret final", () => {
  const s = slugify("a".repeat(30) + " " + "b".repeat(30));
  expect(s.length).toBeLessThanOrEqual(40);
  expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
});
```

- [ ] **Étape 2 : lancer, ça échoue** — `pnpm --filter @relais/shared test -- slug` → ÉCHEC, module introuvable.
- [ ] **Étape 3 : implémenter `slugify`** (`normalize("NFD")` puis retrait des diacritiques, tout ce qui n'est pas `[a-z0-9]` devient `-`, tirets fusionnés et retirés aux bords, coupe à 40 puis retrait du tiret final ; chaîne vide → `chauffeur`).
- [ ] **Étape 4 : lancer, ça passe** — `pnpm --filter @relais/shared test` → RÉUSSITE.
- [ ] **Étape 5 : commit** — `git commit -m "Connexion : lien public à partir du nom de la société"`

### Task 2: session serveur et `requireDriverId`

**Fichiers :**
- Créer : `apps/web/src/lib/neon-auth.ts`, `apps/web/src/lib/auth.ts`, `apps/web/src/app/api/auth/[...path]/route.ts`, `apps/web/src/middleware.ts`
- Modifier : `apps/web/package.json` (dépendance `@neon/auth`), `.env.example` (`NEON_AUTH_COOKIE_SECRET=` sous `NEON_AUTH_BASE_URL`)
- Test : `apps/web/src/lib/auth.test.ts`

**Interfaces :**
- Produit :

```ts
// neon-auth.ts
export function getAuth(): ReturnType<typeof createNeonAuth>; // créée au premier appel ; lève une erreur claire si une variable manque
// auth.ts
export type CurrentUser = { id: string; name: string; email: string; emailVerified: boolean };
export class NotSignedInError extends Error {}
export class NoDriverProfileError extends Error {}
export async function getCurrentUser(): Promise<CurrentUser | null>;
export async function requireDriverId(): Promise<string>; // NotSignedInError sans session, NoDriverProfileError sans ligne app.drivers
```

`getAuth()` : `createNeonAuth({ baseUrl, cookies: { secret }, logLevel: "warn" })`, avec `logger` qui ne transmet que le message et `code`, jamais le corps des requêtes. Route proxy : `export const { GET, POST, PUT, PATCH, DELETE } = getAuth().handler();` (évalué au chargement de la route, pas au build : la route est dynamique). `middleware.ts` : `getAuth().middleware({ loginUrl: "/connexion" })`, `matcher: ["/espace/:path*", "/bienvenue"]`. `requireDriverId` lit la session puis, sous `withUser(user.id, …)`, `SELECT 1 FROM app.drivers WHERE id = ${user.id}`.

- [ ] **Étape 1 : écrire les tests qui échouent** (avec `vi.mock("@/lib/neon-auth")` et `vi.mock("@/lib/db")`)

```ts
it("sans session : NotSignedInError", async () => { /* getSession → { data: null } */ await expect(requireDriverId()).rejects.toBeInstanceOf(NotSignedInError); });
it("session sans fiche chauffeur : NoDriverProfileError", async () => { /* withUser → [[]] */ });
it("session et fiche : renvoie l'identifiant", async () => { /* withUser → [[{ "?column?": 1 }]] → "11111111-…" */ });
it("la requête passe par withUser avec l'identifiant de la session", async () => { /* withUser appelé avec user.id */ });
it("getCurrentUser renvoie null sans session", async () => { /* … */ });
it("getAuth lève une erreur claire si NEON_AUTH_COOKIE_SECRET manque ou fait moins de 32 caractères", () => { /* vi.stubEnv ; import réel de neon-auth avec createNeonAuth mocké */ });
```

- [ ] **Étape 2 : lancer, ça échoue** — `pnpm --filter @relais/web test -- auth` → ÉCHEC.
- [ ] **Étape 3 : implémenter les quatre fichiers.**
- [ ] **Étape 4 : lancer les tests et les types** — `pnpm --filter @relais/web test` puis `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 : commit** — `git commit -m "Connexion : session Neon Auth et requireDriverId"`

### Task 3: création de la fiche chauffeur

**Fichiers :**
- Créer : `apps/web/src/lib/drivers/create-profile.ts`
- Test : `apps/web/src/lib/drivers/create-profile.test.ts`

**Interfaces :**
- Consomme : `slugify` (Task 1), `normalizePhone` (plan précédent), `withUser`.
- Produit :

```ts
export const driverProfileInput; // zod : companyName 2–80, city 2–60, phone facultatif
export type DriverProfileInput = { companyName: string; city: string; phone?: string };
export class ProfileInputError extends Error { field: "companyName" | "city" | "phone" }
export async function createDriverProfile(user: { id: string; name: string; email: string }, input: unknown): Promise<{ slug: string }>;
```

Sous un seul `withUser(user.id, …)` : `INSERT INTO app.profiles (id, role, display_name, email, phone) VALUES (…, 'driver', …) ON CONFLICT (id) DO NOTHING`, puis `INSERT INTO app.drivers (id, slug, company_name, city) VALUES (…) ON CONFLICT (id) DO NOTHING RETURNING slug`. Si aucune ligne n'est renvoyée (fiche déjà créée), relire `SELECT slug FROM app.drivers WHERE id = …` et la renvoyer. Erreur `23505` sur le slug : réessayer avec `slugify(nom, 2)`, puis 3, jusqu'à 9 ; au-delà, ajouter les 6 premiers caractères de l'identifiant. `display_name` = nom de la session, coupé à 80 caractères (2 au moins, sinon le nom de la société).

- [ ] **Étape 1 : écrire les tests qui échouent** (`withUser` mocké)

```ts
it("crée profil et fiche, renvoie le lien", async () => { /* → { slug: "goloire-cab" } ; requêtes INSERT profiles puis drivers */ });
it("nom de société déjà pris : suffixe -2", async () => { /* 1er appel rejette { code: "23505", constraint: "drivers_slug_key" } → 2e appel avec "vtc-nantes-2" */ });
it("double envoi : renvoie la fiche existante sans erreur", async () => { /* RETURNING vide → SELECT slug → { slug: "goloire-cab" } */ });
it("téléphone illisible : ProfileInputError sur phone", async () => { /* phone "12" */ });
it("société trop courte : ProfileInputError sur companyName", async () => { /* "A" */ });
it("ne fixe jamais le statut ni la formule", async () => { /* aucune requête ne contient status ni plan */ });
```

- [ ] **Étape 2 : lancer, ça échoue** — `pnpm --filter @relais/web test -- create-profile` → ÉCHEC.
- [ ] **Étape 3 : implémenter `createDriverProfile`.**
- [ ] **Étape 4 : lancer, ça passe** — `pnpm --filter @relais/web test` → RÉUSSITE.
- [ ] **Étape 5 : commit** — `git commit -m "Connexion : création de la fiche chauffeur"`

### Task 4: pages d'inscription, de code, de connexion, de fiche et d'espace

**Fichiers :**
- Créer : `apps/web/src/lib/auth-messages.ts` ; `apps/web/src/app/inscription/page.tsx`, `apps/web/src/app/inscription/actions.ts` ; `apps/web/src/app/inscription/code/page.tsx`, `apps/web/src/app/inscription/code/actions.ts` ; `apps/web/src/app/connexion/page.tsx`, `apps/web/src/app/connexion/actions.ts` ; `apps/web/src/app/bienvenue/page.tsx`, `apps/web/src/app/bienvenue/actions.ts` ; `apps/web/src/app/espace/page.tsx`, `apps/web/src/app/espace/actions.ts`
- Modifier : `apps/web/src/app/layout.tsx` (lien « Connexion » dans la barre du haut)
- Test : `apps/web/src/lib/auth-messages.test.ts`, `apps/web/src/app/auth-actions.test.ts`

**Interfaces :**
- Consomme : `getAuth`, `getCurrentUser`, `requireDriverId`, `NoDriverProfileError` (Task 2), `createDriverProfile`, `ProfileInputError` (Task 3).
- Produit : `authErrorMessage(code: string | undefined): string` ; server actions `signUpAction`, `verifyCodeAction`, `resendCodeAction`, `signInAction`, `completeProfileAction`, `signOutAction`, toutes `(prev: { error: string } | null, form: FormData) => Promise<{ error: string } | null>` (sauf `signOutAction(): Promise<void>`), qui redirigent en cas de succès.

Parcours : `/inscription` (prénom et nom, e-mail, mot de passe de 10 caractères au moins) → `auth.signUp.email` → redirection `/inscription/code?email=…` → `auth.emailOtp.verifyEmail` (connexion automatique) → `/bienvenue` (société, ville, téléphone) → `/espace`. `/connexion` → `auth.signIn.email` → `/espace` ; si `requireDriverId` lève `NoDriverProfileError`, `/espace` redirige vers `/bienvenue`. Une action sans session redirige vers `/connexion`. `/espace` affiche « Bonjour {prénom} », le lien public `/{slug}` et l'état « Ta fiche est en cours de vérification par XCELL » tant que le statut est `pending`, plus un bouton « Me déconnecter ». Les composants qui lisent la session sont dans un `<Suspense>`.

Messages (`authErrorMessage`) :

| Code | Message |
| --- | --- |
| `user_already_exists`, `USER_ALREADY_EXISTS` | Un compte existe déjà avec cet e-mail. Connecte-toi. |
| `invalid_credentials`, `INVALID_EMAIL_OR_PASSWORD` | E-mail ou mot de passe incorrect. |
| `invalid_otp`, `INVALID_OTP`, `OTP_EXPIRED` | Code faux ou expiré. Demande un nouveau code. |
| `email_not_verified`, `EMAIL_NOT_VERIFIED` | Confirme d'abord ton e-mail avec le code reçu. |
| `password_too_short`, `PASSWORD_TOO_SHORT` | Ton mot de passe doit faire au moins 10 caractères. |
| codes `NETWORK_*` | Connexion impossible pour le moment. Réessaie dans un instant. |
| autre ou absent | Une erreur est survenue. Réessaie. |

- [ ] **Étape 1 : écrire les tests qui échouent**

```ts
// auth-messages.test.ts
it.each([["INVALID_EMAIL_OR_PASSWORD", "E-mail ou mot de passe incorrect."], ["OTP_EXPIRED", "Code faux ou expiré. Demande un nouveau code."],
  ["NETWORK_TIMEOUT", "Connexion impossible pour le moment. Réessaie dans un instant."], [undefined, "Une erreur est survenue. Réessaie."]])(
  "%s", (code, msg) => expect(authErrorMessage(code)).toBe(msg));
// auth-actions.test.ts (getAuth, next/navigation, create-profile mockés ; redirect mocké pour lever une erreur NEXT_REDIRECT lisible)
it("inscription réussie : redirige vers le code avec l'e-mail", async () => { /* redirect("/inscription/code?email=a%40b.fr") */ });
it("inscription : mot de passe de 9 caractères refusé avant tout appel", async () => { /* signUp non appelé, error = message password_too_short */ });
it("inscription : e-mail déjà utilisé, message clair", async () => { /* signUp → { error: { code: "USER_ALREADY_EXISTS" } } */ });
it("code faux : message clair", async () => { /* verifyEmail → { error: { code: "INVALID_OTP" } } */ });
it("fiche sans session : redirige vers /connexion", async () => { /* getCurrentUser → null */ });
it("fiche invalide : message sur le bon champ", async () => { /* createDriverProfile rejette ProfileInputError("city") */ });
it("fiche réussie : redirige vers /espace", async () => { /* … */ });
it("le mot de passe n'apparaît dans aucun console.*", async () => { /* spy console.error/warn/info pendant un signUp en échec */ });
```

- [ ] **Étape 2 : lancer, ça échoue** — `pnpm --filter @relais/web test -- auth-` → ÉCHEC.
- [ ] **Étape 3 : implémenter `authErrorMessage`, les actions, puis les pages** (formulaires avec `useActionState`, `<label>` reliés aux champs, `autocomplete` adaptés : `email`, `new-password`, `current-password`, `one-time-code`, `organization`, `address-level2`, `tel`).
- [ ] **Étape 4 : tests, types, lint** — `pnpm --filter @relais/web test`, `pnpm typecheck`, `pnpm --filter @relais/web lint` → RÉUSSITE pour les trois.
- [ ] **Étape 5 : commit** — `git commit -m "Connexion : inscription, code, connexion, fiche et espace chauffeur"`

### Task 5: réglages Neon Auth de la branche `dev` et documentation

**Fichiers :**
- Modifier : `packages/db/README.md` (section « Connexion »), `README.md`

- [ ] **Étape 1 : lire les réglages actuels** — outil Neon `get_neon_auth_config` sur `cold-thunder-63524520` / `br-broad-water-bgn70qae`. Attendu : e-mail et mot de passe activés, `verify_email_on_sign_up: false`.
- [ ] **Étape 2 : activer la vérification de l'e-mail par code sur `dev` uniquement** — outil `update_auth_email_and_password` : `verify_email_on_sign_up: true`, `require_email_verification: true`, `email_verification_method: "otp"`, `auto_sign_in_after_verification: true`, `revoke_sessions_on_password_reset: true`. Relire avec `get_neon_auth_config`. Attendu : les cinq valeurs appliquées, `main` inchangée.
- [ ] **Étape 3 : documenter** — dans `packages/db/README.md` : Neon Auth activé sur `dev`, liaison `neon_auth.user.id` = `app.profiles.id`, variables `NEON_AUTH_BASE_URL` et `NEON_AUTH_COOKIE_SECRET`, réglages ci-dessus, et le fait que `main` et le domaine de production restent à faire avec l'accord de Mehdi. Dans `README.md` : les pages `/inscription`, `/connexion`, `/espace`.
- [ ] **Étape 4 : suite complète** — `pnpm test` et `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 5 : commit** — `git commit -m "Connexion : réglages Neon Auth de dev et documentation"`

### Task 6: débloquer la route d'analyse

- [ ] **Étape 1 :** exécuter la Task 6 du plan `docs/superpowers/plans/2026-12-16-coller-une-demande.md`, avec ces deux précisions : `requireDriverId()` s'appelle sans argument ; `NotSignedInError` → 401 « Connecte-toi pour coller une demande. », `NoDriverProfileError` → 403 « Termine ton inscription pour coller une demande. ». Ajouter le test du 403. Fixer un délai maximal de 20 secondes à l'appel d'IA (`timeout: 20_000` dans les options de `messages.create`) et le tester.
- [ ] **Étape 2 :** `pnpm test` et `pnpm typecheck` → RÉUSSITE.
- [ ] **Étape 3 : commit** — `git commit -m "Coller une demande : route d'analyse réservée aux chauffeurs connectés"`
