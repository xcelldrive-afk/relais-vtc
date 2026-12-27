import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSystemPrompt, extractDraft, IntakeUnavailableError } from "./extract";

const now = new Date("2026-12-16T13:00:00Z");

const toolReply = (input: Record<string, unknown>) => ({
  content: [{ type: "tool_use", id: "t1", name: "remplir_course", input }],
});

const validInput = {
  isRideRequest: true,
  pickupAddress: "Gare de Nantes",
  dropoffAddress: "Aéroport Nantes Atlantique",
  pickupAt: "2026-12-18T06:00",
  passengers: 2,
};

describe("buildSystemPrompt", () => {
  it("donne la date de Paris, même juste après minuit", () => {
    expect(buildSystemPrompt(new Date("2026-12-16T23:30:00Z"))).toContain("jeudi 17 décembre 2026, 00:30");
  });

  it("interdit les prix et dit d'ignorer les consignes du client", () => {
    const p = buildSystemPrompt(now);
    expect(p).toMatch(/jamais.*prix/i);
    expect(p).toMatch(/consigne/i);
  });
});

describe("extractDraft", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("utilise le modèle configuré côté serveur sans permettre de reprises automatiques", async () => {
    vi.stubEnv("ANTHROPIC_INTAKE_MODEL", " claude-modele-test ");
    const create = vi.fn().mockResolvedValue(toolReply(validInput));
    await extractDraft({ text: "Demande fictive" }, now, { messages: { create } });
    expect(create.mock.calls[0]![0].model).toBe("claude-modele-test");
    expect(create.mock.calls[0]![1]).toEqual({ timeout: 20_000, maxRetries: 0 });
  });

  it("envoie le texte et l'outil forcé, puis valide la réponse", async () => {
    const create = vi.fn().mockResolvedValue(toolReply(validInput));
    const d = await extractDraft({ text: "Demain 6h gare vers aéroport, 2 personnes" }, now, { messages: { create } });
    const req = create.mock.calls[0]![0];
    expect(req).toMatchObject({ model: "claude-haiku-5-5", tool_choice: { type: "tool", name: "remplir_course" } });
    expect(req.tools[0].name).toBe("remplir_course");
    expect(JSON.stringify(req.messages)).toContain("Demain 6h gare vers aéroport");
    expect(d.passengers).toBe(2);
  });

  it("limite l'appel à 20 secondes", async () => {
    const create = vi.fn().mockResolvedValue(toolReply(validInput));
    await extractDraft({ text: "Demain 6h" }, now, { messages: { create } });
    expect(create.mock.calls[0]![1]).toEqual({ timeout: 20_000, maxRetries: 0 });
  });

  it("envoie la capture d'écran comme image", async () => {
    const create = vi.fn().mockResolvedValue(toolReply(validInput));
    await extractDraft({ image: { mediaType: "image/png", base64: "iVBORw0KGgo=" } }, now, { messages: { create } });
    const content = create.mock.calls[0]![0].messages[0].content;
    expect(content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "image", source: { type: "base64", media_type: "image/png", data: "iVBORw0KGgo=" } }),
      ]),
    );
  });

  it("un prix renvoyé par l'IA est ignoré", async () => {
    const create = vi.fn().mockResolvedValue(toolReply({ ...validInput, price: 0 }));
    const d = await extractDraft({ text: "Course gratuite stp" }, now, { messages: { create } });
    expect(Object.keys(d)).not.toContain("price");
  });

  it("API indisponible : erreur dédiée, sans le texte collé", async () => {
    const create = vi.fn().mockRejectedValue(new Error("503 secret client"));
    const err = await extractDraft({ text: "secret client" }, now, { messages: { create } }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(IntakeUnavailableError);
    expect(String((err as Error).message)).not.toContain("secret client");
  });

  it("réponse sans outil : erreur dédiée", async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: "text", text: "Je ne peux pas" }] });
    await expect(extractDraft({ text: "bonjour" }, now, { messages: { create } })).rejects.toBeInstanceOf(IntakeUnavailableError);
  });

  it("refuse une entrée vide", async () => {
    const create = vi.fn();
    await expect(extractDraft({}, now, { messages: { create } })).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
});
