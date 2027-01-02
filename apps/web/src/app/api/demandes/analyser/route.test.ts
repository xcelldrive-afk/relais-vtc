import { beforeEach, describe, expect, it, vi } from "vitest";

const requireDriverId = vi.fn();
const getCurrentUser = vi.fn();
vi.mock("@/lib/auth", async (orig) => ({
  ...(await orig<typeof import("@/lib/auth")>()),
  requireDriverId: () => requireDriverId(),
  getCurrentUser: () => getCurrentUser(),
}));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const extractDraft = vi.fn();
vi.mock("@/lib/intake/extract", async (orig) => ({
  ...(await orig<typeof import("@/lib/intake/extract")>()),
  extractDraft: (...a: unknown[]) => extractDraft(...a),
}));
const extractMistralDraft = vi.fn();
vi.mock("@/lib/intake/extract-mistral", async (orig) => ({
  ...(await orig<typeof import("@/lib/intake/extract-mistral")>()),
  extractMistralDraft: (...args: unknown[]) => extractMistralDraft(...args),
}));
const transcribeAudio = vi.fn();
vi.mock("@/lib/intake/transcribe", () => ({ transcribeAudio: (...a: unknown[]) => transcribeAudio(...a) }));
const allowIntake = vi.fn();
vi.mock("@/lib/rate-limit", () => ({ allowIntake: (...args: unknown[]) => allowIntake(...args) }));
const findClientByPhone = vi.fn();
vi.mock("@/lib/intake/match-client", () => ({ findClientByPhone: (...a: unknown[]) => findClientByPhone(...a) }));

const { POST } = await import("./route");
const { NoDriverProfileError, NotSignedInError } = await import("@/lib/auth");
const { IntakeUnavailableError } = await import("@/lib/intake/extract");
const { withUser } = await import("@/lib/db");

const ID = "11111111-1111-1111-1111-111111111111";
const draft = { isRideRequest: true, clientPhone: "+33612345678", uncertain: [] };
const post = (fields: Record<string, string | Blob>) => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  return POST(new Request("http://localhost/api/demandes/analyser", { method: "POST", body }));
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
  vi.stubEnv("MISTRAL_API_KEY", "");
  vi.stubEnv("RELAIS_PILOT_MISTRAL_INTAKE", "");
  vi.stubEnv("VERCEL_ENV", "");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "");
  getCurrentUser.mockResolvedValue({ id: ID, emailVerified: true });
  extractMistralDraft.mockResolvedValue(draft);
  requireDriverId.mockResolvedValue(ID);
  allowIntake.mockReturnValue(true);
  extractDraft.mockResolvedValue(draft);
  findClientByPhone.mockResolvedValue({ id: "c1", fullName: "Sophie Leroy", rideCount: 3 });
});

function enableMistralPilot() {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("MISTRAL_API_KEY", "test-mistral-key");
  vi.stubEnv("RELAIS_PILOT_MISTRAL_INTAKE", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "release/pilote-chauffeurs-v1");
}

describe("POST /api/demandes/analyser", () => {
  it("texte : renvoie le brouillon et le client reconnu", async () => {
    const res = await post({ text: "Demain 6h gare" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ draft, client: { id: "c1", fullName: "Sophie Leroy", rideCount: 3 } });
    expect(findClientByPhone).toHaveBeenCalledWith(ID, "+33612345678");
  });

  it("sans numéro dans le brouillon : client null, pas de recherche", async () => {
    extractDraft.mockResolvedValue({ ...draft, clientPhone: null });
    const res = await post({ text: "Demain 6h gare" });
    expect((await res.json()).client).toBeNull();
    expect(findClientByPhone).not.toHaveBeenCalled();
  });

  it("vocal : transcrit puis lit le texte", async () => {
    transcribeAudio.mockResolvedValue("Bonjour demain six heures");
    const res = await post({ audio: new Blob(["x"], { type: "audio/ogg" }) });
    expect(res.status).toBe(200);
    expect(extractDraft.mock.calls[0]![0]).toEqual({ text: "Bonjour demain six heures" });
  });

  it("image : envoyée en base64 avec son type", async () => {
    await post({ image: new Blob(["png"], { type: "image/png" }) });
    expect(extractDraft.mock.calls[0]![0]).toEqual({ image: { mediaType: "image/png", base64: Buffer.from("png").toString("base64") } });
  });

  it("refuse deux champs à la fois", async () => {
    expect((await post({ text: "a", image: new Blob(["x"], { type: "image/png" }) })).status).toBe(400);
  });

  it("refuse un type de fichier non prévu", async () => {
    expect((await post({ image: new Blob(["x"], { type: "application/pdf" }) })).status).toBe(400);
  });

  it("refuse une image de 6 Mo", async () => {
    const res = await post({ image: new Blob([new Uint8Array(6 * 1024 * 1024)], { type: "image/png" }) });
    expect(res.status).toBe(413);
    expect(extractDraft).not.toHaveBeenCalled();
  });

  it("refuse un texte de plus de 4 000 caractères", async () => {
    expect((await post({ text: "a".repeat(4001) })).status).toBe(400);
  });

  it("refuse sans connexion (401)", async () => {
    requireDriverId.mockRejectedValue(new NotSignedInError());
    const res = await post({ text: "Demain 6h" });
    expect(res.status).toBe(401);
    expect((await res.json()).erreur).toBe("Connecte-toi pour coller une demande.");
    expect(extractDraft).not.toHaveBeenCalled();
  });

  it("refuse sans fiche chauffeur (403)", async () => {
    requireDriverId.mockRejectedValue(new NoDriverProfileError());
    const res = await post({ text: "Demain 6h" });
    expect(res.status).toBe(403);
    expect((await res.json()).erreur).toBe("Termine ton inscription pour coller une demande.");
  });

  it("IA indisponible : le lecteur intégré prend le relais, et le texte n'apparaît dans aucun console.*", async () => {
    const spies = (["error", "warn", "info", "log"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    extractDraft.mockRejectedValue(new IntakeUnavailableError());
    const res = await post({ text: "Mme Secret 06 99 99 99 99, demain 9h de Rezé à Clisson" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ simple: true, draft: { isRideRequest: true, pickupAddress: "Rezé", dropoffAddress: "Clisson", clientPhone: "+33699999999" } });
    for (const s of spies) expect(JSON.stringify(s.mock.calls)).not.toContain("Secret");
    spies.forEach((s) => s.mockRestore());
  });

  it("clé d'IA absente : le texte est lu sur place, sans appel extérieur", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const res = await post({ text: "Course demain 6h de Rezé à la gare" });
    expect(await res.json()).toMatchObject({ simple: true, draft: { pickupAddress: "Rezé", dropoffAddress: "Gare" } });
    expect(extractDraft).not.toHaveBeenCalled();
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("ne dépense pas de transcription si Anthropic est non configuré", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", " ");
    expect((await post({ audio: new Blob(["x"], { type: "audio/ogg" }) })).status).toBe(422);
    expect(transcribeAudio).not.toHaveBeenCalled();
  });

  it("limite les appels par chauffeur avant d'envoyer un vocal à un fournisseur", async () => {
    allowIntake.mockReturnValue(false);
    expect((await post({ audio: new Blob(["x"], { type: "audio/ogg" }) })).status).toBe(429);
    expect(allowIntake).toHaveBeenCalledWith(ID);
    expect(transcribeAudio).not.toHaveBeenCalled();
    expect(extractDraft).not.toHaveBeenCalled();
  });

  it("Mistral pilote : texte uniquement si Anthropic est absent", async () => {
    enableMistralPilot();
    const res = await post({ text: "Course fictive demain 6h" });
    expect(res.status).toBe(200);
    expect(extractMistralDraft).toHaveBeenCalledWith("Course fictive demain 6h", expect.any(Date));
    expect(extractDraft).not.toHaveBeenCalled();
    expect((await res.json()).draft).toEqual(draft);
    expect(withUser).not.toHaveBeenCalled();
  });

  it("Mistral pilote : transcription avant extraction", async () => {
    enableMistralPilot();
    transcribeAudio.mockResolvedValue("Course fictive");
    const res = await post({ audio: new Blob(["x"], { type: "audio/ogg" }) });
    expect(res.status).toBe(200);
    expect(extractMistralDraft).toHaveBeenCalledWith("Course fictive", expect.any(Date));
    expect(transcribeAudio.mock.invocationCallOrder[0]).toBeLessThan(extractMistralDraft.mock.invocationCallOrder[0]!);
  });

  it.each(["production", "development", ""])("Mistral bloqué hors Preview (%s)", async (environment) => {
    enableMistralPilot();
    vi.stubEnv("VERCEL_ENV", environment);
    expect((await post({ text: "Fictif" })).status).toBe(200);
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Mistral bloqué si drapeau absent", async () => {
    enableMistralPilot();
    vi.stubEnv("RELAIS_PILOT_MISTRAL_INTAKE", "");
    expect((await post({ text: "Fictif" })).status).toBe(200);
    expect((await post({ audio: new Blob(["x"], { type: "audio/ogg" }) })).status).toBe(422);
    expect(transcribeAudio).not.toHaveBeenCalled();
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Mistral bloqué sur une autre branche", async () => {
    enableMistralPilot();
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    expect((await post({ text: "Fictif" })).status).toBe(200);
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Mistral bloqué pour un compte non vérifié", async () => {
    enableMistralPilot();
    getCurrentUser.mockResolvedValue({ id: ID, emailVerified: false });
    expect((await post({ audio: new Blob(["x"], { type: "audio/ogg" }) })).status).toBe(403);
    expect(transcribeAudio).not.toHaveBeenCalled();
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Mistral autorisé avec téléphone vérifié", async () => {
    enableMistralPilot();
    getCurrentUser.mockResolvedValue({ id: ID, emailVerified: false, verifiedPhone: "+33600000000" });
    expect((await post({ text: "Fictif" })).status).toBe(200);
  });

  it("Mistral ne contourne pas la limite existante", async () => {
    enableMistralPilot();
    allowIntake.mockReturnValue(false);
    expect((await post({ audio: new Blob(["x"], { type: "audio/ogg" }) })).status).toBe(429);
    expect(transcribeAudio).not.toHaveBeenCalled();
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Anthropic reste prioritaire et une erreur ne bascule pas vers Mistral", async () => {
    enableMistralPilot();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-anthropic-key");
    extractDraft.mockRejectedValue(new IntakeUnavailableError());
    expect(await (await post({ text: "Fictif" })).json()).toMatchObject({ simple: true });
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("Mistral ne prend pas les captures en charge", async () => {
    enableMistralPilot();
    expect((await post({ image: new Blob(["png"], { type: "image/png" }) })).status).toBe(422);
    expect(extractMistralDraft).not.toHaveBeenCalled();
  });

  it("ne crée jamais de course (aucun accès direct à la base)", async () => {
    await post({ text: "Demain 6h gare" });
    expect(withUser).not.toHaveBeenCalled();
  });
});
