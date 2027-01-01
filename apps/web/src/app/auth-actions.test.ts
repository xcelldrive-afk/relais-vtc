import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = {
  signUp: { email: vi.fn() },
  signIn: { email: vi.fn() },
  emailOtp: { verifyEmail: vi.fn(), sendVerificationOtp: vi.fn() },
  signOut: vi.fn(),
};
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => auth }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
const getCurrentUser = vi.fn();
vi.mock("@/lib/auth", () => ({ getCurrentUser: () => getCurrentUser() }));
const createDriverProfile = vi.fn();
vi.mock("@/lib/drivers/create-profile", async (orig) => ({
  ...(await orig<typeof import("@/lib/drivers/create-profile")>()),
  createDriverProfile: (...a: unknown[]) => createDriverProfile(...a),
}));

const owner = vi.fn();
vi.mock("@/lib/db", async (orig) => ({ ...(await orig<typeof import("@/lib/db")>()), sqlOwner: () => owner }));

const { signUpAction } = await import("./inscription/actions");
const { verifyCodeAction, resendCodeAction } = await import("./inscription/code/actions");
const { signInAction } = await import("./connexion/actions");
const { completeProfileAction } = await import("./bienvenue/actions");
const { ProfileInputError } = await import("@/lib/drivers/create-profile");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const user = { id: "11111111-1111-1111-1111-111111111111", name: "Mehdi Test", email: "a@b.fr", emailVerified: true };

beforeEach(() => {
  vi.resetAllMocks();
  visitor++;
  vi.stubEnv("RELAIS_PILOT", "1");
});
afterEach(() => vi.unstubAllEnvs());

let visitor = 0;
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": `203.0.113.${visitor}` }) }));

describe("comptes ouverts à tous", () => {
  const f = () => form({ name: "Autre Test", email: "inconnu@b.fr", password: "motdepasse12" });
  beforeEach(() => { visitor++; vi.stubEnv("RELAIS_PILOT", ""); vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("RELAIS_APP_COMPLETE", "1"); vi.stubEnv("RELAIS_COMPTES_OUVERTS", "1"); auth.signUp.email.mockResolvedValue({}); auth.emailOtp.sendVerificationOtp.mockResolvedValue({}); });
  it("sans invitation : compte créé et code envoyé, sans lire la base ; au sixième essai, refus", async () => {
    for (let i = 0; i < 5; i++) await expect(signUpAction(null, f())).rejects.toThrow("REDIRECT:/inscription/code");
    expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(5); expect(owner).not.toHaveBeenCalled();
    expect((await signUpAction(null, f()))?.error).toMatch(/Trop de demandes/); expect(auth.signUp.email).toHaveBeenCalledTimes(5);
  });
  it("passager et entreprise : ouverts aussi", async () => {
    for (const espace of ["passager", "entreprise"]) await expect(signUpAction(null, form({ name: "Autre Test", email: "inconnu@b.fr", password: "motdepasse12", espace }))).rejects.toThrow(`REDIRECT:/inscription/code?email=inconnu%40b.fr&espace=${espace}`);
    expect(owner).not.toHaveBeenCalled();
  });
  it("connexion : adresse non confirmée, retour au code ; confirmée, espace ouvert", async () => {
    auth.signIn.email.mockResolvedValue({ data: { user: { emailVerified: false } }, error: null });
    await expect(signInAction(null, f())).rejects.toThrow("REDIRECT:/inscription/code?email=inconnu%40b.fr&envoi=reprendre");
    auth.signIn.email.mockResolvedValue({ data: { user: { emailVerified: true } }, error: null });
    await expect(signInAction(null, f())).rejects.toThrow("REDIRECT:/espace");
  });
  it("renvoi du code : trois fois par adresse, puis refus", async () => {
    for (let i = 0; i < 3; i++) expect((await resendCodeAction(null, form({ email: "victime@b.fr" })))?.info).toBeTruthy();
    expect((await resendCodeAction(null, form({ email: "victime@b.fr" })))?.error).toMatch(/Trop de demandes/);
  });
});

describe("essai privé", () => {
  const live = () => { vi.stubEnv("RELAIS_PILOT", ""); vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("RELAIS_APP_COMPLETE", "1"); vi.stubEnv("RELAIS_INVITES", "a@b.fr"); };
  it("sans invitation : ni inscription ni connexion, rien n'est demandé au fournisseur", async () => {
    live(); owner.mockResolvedValue([{ ok: false }]);
    const f = form({ name: "Autre Test", email: "autre@b.fr", password: "motdepasse12" });
    expect((await signUpAction(null, f))?.error).toMatch(/sur invitation/);
    expect((await signInAction(null, f))?.error).toMatch(/sur invitation/);
    expect(auth.signUp.email).not.toHaveBeenCalled();
    expect(auth.signIn.email).not.toHaveBeenCalled();
  });
  it("lien d'invitation : prend une place, puis inscription ; lien coupé : refus clair", async () => {
    live();
    const f = form({ name: "Autre Test", email: "autre@b.fr", password: "motdepasse12", invitation: "A".repeat(24) });
    owner.mockResolvedValue([{ ok: false }]);
    expect((await signUpAction(null, f))?.error).toMatch(/expiré, coupé ou complet/);
    expect(auth.signUp.email).not.toHaveBeenCalled();
    owner.mockResolvedValue([{ ok: true }]); auth.signUp.email.mockResolvedValue({ data: {}, error: null }); auth.emailOtp.sendVerificationOtp.mockResolvedValue({ data: {}, error: null });
    await expect(signUpAction(null, f)).rejects.toThrow("REDIRECT:/inscription/code");
    expect(owner.mock.calls.at(-1)![0].join("")).toContain("app.claim_driver_invite");
  });
  it("mot de passe trop court : aucune place prise", async () => {
    live();
    expect((await signUpAction(null, form({ name: "Autre Test", email: "autre@b.fr", password: "court", invitation: "A".repeat(24) })))?.error).toMatch(/10 caractères/);
    expect(owner).not.toHaveBeenCalled();
  });
  it("ne renvoie ni vérifie de code pour une adresse non invitée",async()=>{
    live(); owner.mockResolvedValue([{ok:false}]);
    auth.emailOtp.sendVerificationOtp.mockResolvedValue({});auth.emailOtp.verifyEmail.mockResolvedValue({});
    const f=form({email:"anon@example.test",code:"123456"});
    expect((await resendCodeAction(null,f))?.error).toMatch(/sur invitation/);
    expect((await verifyCodeAction(null,f))?.error).toMatch(/sur invitation/);
    expect(auth.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();expect(auth.emailOtp.verifyEmail).not.toHaveBeenCalled();
  });
  it("adresse invitée : inscription normale", async () => {
    live();
    auth.signUp.email.mockResolvedValue({ data: {}, error: null }); auth.emailOtp.sendVerificationOtp.mockResolvedValue({ data: {}, error: null });
    await expect(signUpAction(null, form({ name: "Mehdi Test", email: "A@b.fr", password: "motdepasse12" }))).rejects.toThrow("REDIRECT:/inscription/code");
  });
});

describe("inscription", () => {
  it("réussie : envoie le premier code puis ouvre l’écran de confirmation", async () => {
    auth.signUp.email.mockResolvedValueOnce({ data: {}, error: null });
    auth.emailOtp.sendVerificationOtp.mockResolvedValueOnce({ data: {}, error: null });
    await expect(signUpAction(null, form({ name: "Chauffeur Test", email: " TEST@example.com ", password: "motdepasse10" }))).rejects.toThrow(
      "REDIRECT:/inscription/code?email=test%40example.com",
    );
    expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(1);
    expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledWith({ email: "test@example.com", type: "email-verification" });
    expect(auth.signUp.email.mock.invocationCallOrder[0]).toBeLessThan(auth.emailOtp.sendVerificationOtp.mock.invocationCallOrder[0]!);
  });

  it("compte ouvert, envoi indisponible : propose le renvoi sans recréer le compte", async () => {
    auth.signUp.email.mockResolvedValueOnce({ data: {}, error: null });
    auth.emailOtp.sendVerificationOtp.mockRejectedValueOnce(new Error("provider unavailable"));
    await expect(signUpAction(null, form({ name: "Chauffeur Test", email: "a@b.fr", password: "motdepasse10" }))).rejects.toThrow(
      "REDIRECT:/inscription/code?email=a%40b.fr&envoi=relance",
    );
    expect(auth.signUp.email).toHaveBeenCalledTimes(1);
  });

  it("hors pilote : ne change pas la politique d’envoi existante", async () => {
    vi.stubEnv("RELAIS_PILOT", "0");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    auth.signUp.email.mockResolvedValueOnce({ data: {}, error: null });
    await expect(signUpAction(null, form({ name: "Chauffeur Test", email: "a@b.fr", password: "motdepasse10" }))).rejects.toThrow(
      "REDIRECT:/inscription/code?email=a%40b.fr",
    );
    expect(auth.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();
  });

  it("mot de passe de 9 caractères refusé avant tout appel", async () => {
    await expect(signUpAction(null, form({ name: "Mehdi", email: "a@b.fr", password: "123456789" }))).resolves.toEqual({
      error: "Ton mot de passe doit faire au moins 10 caractères.",
    });
    expect(auth.signUp.email).not.toHaveBeenCalled();
  });

  it("e-mail déjà utilisé : message clair", async () => {
    auth.signUp.email.mockResolvedValue({ data: null, error: { code: "USER_ALREADY_EXISTS", message: "raw" } });
    await expect(signUpAction(null, form({ name: "Mehdi", email: "a@b.fr", password: "motdepasse10" }))).resolves.toEqual({
      error: "Un compte existe déjà avec cet e-mail. Connecte-toi.",
    });
  });

  it("le mot de passe n'apparaît dans aucun console.*", async () => {
    const spies = (["error", "warn", "info", "log"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    auth.signUp.email.mockResolvedValue({ data: null, error: { code: "NETWORK_TIMEOUT" } });
    await signUpAction(null, form({ name: "Mehdi", email: "a@b.fr", password: "SecretUnique42" }));
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("SecretUnique42");
    spies.forEach((s) => s.mockRestore());
  });
});

describe("code", () => {
  it("sur le pilote refuse les adresses invalides avant d'appeler le fournisseur",async()=>{
    auth.emailOtp.sendVerificationOtp.mockResolvedValue({});auth.emailOtp.verifyEmail.mockResolvedValue({});
    const f=form({email:"invalide",code:"123456"});
    expect((await resendCodeAction(null,f))?.error).toBeTruthy();
    expect((await verifyCodeAction(null,f))?.error).toBeTruthy();
    expect(auth.emailOtp.sendVerificationOtp).not.toHaveBeenCalled();expect(auth.emailOtp.verifyEmail).not.toHaveBeenCalled();
  });
  it("sur le pilote limite les renvois à trois pour la même adresse",async()=>{
    auth.emailOtp.sendVerificationOtp.mockResolvedValue({});
    const f=form({email:"limite-pilote@example.test"});
    for(let i=0;i<3;i++)expect((await resendCodeAction(null,f))?.info).toBeTruthy();
    expect((await resendCodeAction(null,f))?.error).toMatch(/Trop de demandes/);
    expect(auth.emailOtp.sendVerificationOtp).toHaveBeenCalledTimes(3);
  });
  it("code faux : message clair", async () => {
    auth.emailOtp.verifyEmail.mockResolvedValue({ data: null, error: { code: "INVALID_OTP" } });
    await expect(verifyCodeAction(null, form({ email: "a@b.fr", code: "123456" }))).resolves.toEqual({
      error: "Code faux ou expiré. Demande un nouveau code.",
    });
  });

  it("code juste et session vérifiée du même compte : redirige vers la fiche", async () => {
    auth.emailOtp.verifyEmail.mockResolvedValue({ data: {}, error: null });
    getCurrentUser.mockResolvedValue(user);
    await expect(verifyCodeAction(null, form({ email: "a@b.fr", code: "123456" }))).rejects.toThrow("REDIRECT:/bienvenue");
  });

  it.each([null, { ...user, email: "autre@example.test" }, { ...user, emailVerified: false }])("code correct sans session correspondante %s : connexion explicite", async (session) => {
    auth.emailOtp.verifyEmail.mockResolvedValue({ data: {}, error: null });
    getCurrentUser.mockResolvedValue(session);
    await expect(verifyCodeAction(null, form({ email: "a@b.fr", code: "123456" }))).rejects.toThrow("REDIRECT:/connexion?verification=ok");
  });

  it("code correct et lecture de session indisponible : connexion explicite", async () => {
    auth.emailOtp.verifyEmail.mockResolvedValue({ data: {}, error: null });
    getCurrentUser.mockRejectedValue(new Error("session unavailable"));
    await expect(verifyCodeAction(null, form({ email: "a@b.fr", code: "123456" }))).rejects.toThrow("REDIRECT:/connexion?verification=ok");
  });

  it("hors pilote : conserve le parcours historique", async () => {
    vi.stubEnv("RELAIS_PILOT", "0");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    auth.emailOtp.verifyEmail.mockResolvedValue({ data: {}, error: null });
    await expect(verifyCodeAction(null, form({ email: "a@b.fr", code: "123456" }))).rejects.toThrow("REDIRECT:/bienvenue");
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it("renvoyer le code : confirmation", async () => {
    auth.emailOtp.sendVerificationOtp.mockResolvedValue({ data: {}, error: null });
    await expect(resendCodeAction(null, form({ email: "a@b.fr" }))).resolves.toEqual({ info: "Nouveau code envoyé à a@b.fr." });
  });
});

describe("connexion", () => {
  it("réussie : redirige vers l'espace", async () => {
    auth.signIn.email.mockResolvedValue({ data: {}, error: null });
    await expect(signInAction(null, form({ email: "a@b.fr", password: "motdepasse10" }))).rejects.toThrow("REDIRECT:/espace");
  });

  it("e-mail non confirmé : renvoie vers le code", async () => {
    auth.signIn.email.mockResolvedValue({ data: null, error: { code: "EMAIL_NOT_VERIFIED" } });
    await expect(signInAction(null, form({ email: "a@b.fr", password: "motdepasse10" }))).rejects.toThrow(
      "REDIRECT:/inscription/code?email=a%40b.fr&envoi=reprendre",
    );
  });

  it("mauvais mot de passe : message clair", async () => {
    auth.signIn.email.mockResolvedValue({ data: null, error: { code: "INVALID_EMAIL_OR_PASSWORD" } });
    await expect(signInAction(null, form({ email: "a@b.fr", password: "x" }))).resolves.toEqual({
      error: "E-mail ou mot de passe incorrect.",
    });
  });
});

describe("parcours passager distinct du parcours chauffeur", () => {
  const passenger = { email: "a@b.fr", password: "motdepasse10", espace: "passager" };
  it("connexion vérifiée ouvre directement l'espace passager", async () => {
    auth.signIn.email.mockResolvedValueOnce({data:{},error:null});
    await expect(signInAction(null, form(passenger))).rejects.toThrow("REDIRECT:/passager");
  });
  it("inscription conserve le choix passager jusqu'au code", async () => {
    auth.signUp.email.mockResolvedValueOnce({data:{},error:null});
    auth.emailOtp.sendVerificationOtp.mockResolvedValueOnce({data:{},error:null});
    await expect(signUpAction(null, form({...passenger,name:"Passager Test"}))).rejects.toThrow("REDIRECT:/inscription/code?email=a%40b.fr&espace=passager");
  });
  it("connexion non vérifiée conserve le choix passager", async () => {
    auth.signIn.email.mockResolvedValueOnce({error:{code:"EMAIL_NOT_VERIFIED"}});
    await expect(signInAction(null,form(passenger))).rejects.toThrow("REDIRECT:/inscription/code?email=a%40b.fr&envoi=reprendre&espace=passager");
  });
  it("code valide avec session correspondante ouvre l'espace passager", async () => {
    auth.emailOtp.verifyEmail.mockResolvedValueOnce({data:{},error:null});
    getCurrentUser.mockResolvedValue(user);
    await expect(verifyCodeAction(null,form({...passenger,code:"123456"}))).rejects.toThrow("REDIRECT:/passager");
  });
  it("code valide sans session revient à la connexion passager", async () => {
    auth.emailOtp.verifyEmail.mockResolvedValueOnce({data:{},error:null});
    getCurrentUser.mockResolvedValue(null);
    await expect(verifyCodeAction(null,form({...passenger,code:"123456"}))).rejects.toThrow("REDIRECT:/connexion?verification=ok&espace=passager");
  });
  it("aucune redirection arbitraire depuis le champ espace",async()=>{
    auth.signIn.email.mockResolvedValueOnce({data:{},error:null});
    await expect(signInAction(null,form({...passenger,espace:"https://evil.example"}))).rejects.toThrow("REDIRECT:/espace");
  });
  it("mode passager ignoré hors pilote",async()=>{
    vi.stubEnv("RELAIS_PILOT","0");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF","main");
    auth.signIn.email.mockResolvedValueOnce({data:{},error:null});
    await expect(signInAction(null,form(passenger))).rejects.toThrow("REDIRECT:/espace");
  });
});
describe("indisponibilité du parcours chauffeur", () => {
  const retryMessage = { error: "Le service de connexion est momentanément indisponible. Réessaie dans un instant." };
  const secrets = { email: "private-fixture@example.com", password: "SecretFixture42", code: "867530" };

  it("explique un domaine non configuré sans exposer la réponse de Neon", async () => {
    auth.signUp.email.mockResolvedValueOnce({ error: { code: "INVALID_ORIGIN", message: "provider details" } });
    await expect(signUpAction(null, form({ name: "Chauffeur Test", ...secrets }))).resolves.toEqual({
      error: "La connexion n’est pas disponible depuis cette adresse. Ouvre le lien Relais VTC qui t’a été transmis.",
    });
  });

  it("précise quoi faire quand le service de connexion ne répond pas", async () => {
    auth.signIn.email.mockRejectedValueOnce(new Error(secrets.password));
    await expect(signInAction(null, form(secrets))).resolves.toEqual(retryMessage);
  });

  it("conserve l’écran de vérification si le fournisseur échoue", async () => {
    auth.emailOtp.verifyEmail.mockRejectedValueOnce(new Error(secrets.code));
    await expect(verifyCodeAction(null, form(secrets))).resolves.toEqual(retryMessage);
  });

  it("ne prétend pas avoir renvoyé un code si le fournisseur échoue", async () => {
    auth.emailOtp.sendVerificationOtp.mockRejectedValueOnce(new Error(secrets.email));
    await expect(resendCodeAction(null, form(secrets))).resolves.toEqual(retryMessage);
  });
});

describe("fiche", () => {
  it("sans session : redirige vers /connexion", async () => {
    getCurrentUser.mockResolvedValue(null);
    await expect(completeProfileAction(null, form({ companyName: "Goloire Cab", city: "Nantes" }))).rejects.toThrow("REDIRECT:/connexion");
    expect(createDriverProfile).not.toHaveBeenCalled();
  });

  it("champ invalide : message sur le bon champ", async () => {
    getCurrentUser.mockResolvedValue(user);
    createDriverProfile.mockRejectedValue(new ProfileInputError("city"));
    await expect(completeProfileAction(null, form({ companyName: "Goloire Cab", city: "N" }))).resolves.toEqual({
      error: "Indique ta ville.",
    });
  });

  it("réussie : redirige vers /espace, téléphone vide ignoré", async () => {
    getCurrentUser.mockResolvedValue(user);
    createDriverProfile.mockResolvedValue({ slug: "goloire-cab" });
    await expect(completeProfileAction(null, form({ companyName: "Goloire Cab", city: "Nantes", phone: "" }))).rejects.toThrow(
      "REDIRECT:/espace",
    );
    expect(createDriverProfile).toHaveBeenCalledWith(user, { companyName: "Goloire Cab", city: "Nantes", phone: undefined });
  });
});
