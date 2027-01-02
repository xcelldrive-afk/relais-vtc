import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntakeUnavailableError } from "./extract";
import { transcribeAudio } from "./transcribe";

describe("transcribeAudio", () => {
  beforeEach(() => vi.stubEnv("MISTRAL_API_KEY", "cle-de-test"));
  afterEach(() => vi.unstubAllEnvs());

  it("envoie le vocal et renvoie le texte", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ text: "Bonjour, demain 6 heures" })));
    await expect(transcribeAudio(new Blob(["x"], { type: "audio/ogg" }), fetchFn)).resolves.toBe("Bonjour, demain 6 heures");
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://api.mistral.ai/v1/audio/transcriptions");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(init.headers.Authorization).toBe("Bearer cle-de-test");
    const body = init.body as FormData;
    expect([body.get("model"), body.get("language")]).toEqual(["voxtral-mini-transcribe-3", "fr"]);
    expect(body.get("file")).toBeInstanceOf(Blob);
  });

  it("donne au fichier l'extension de son format", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ text: "ok" })));
    await transcribeAudio(new Blob(["x"], { type: "audio/ogg; codecs=opus" }), fetchFn);
    expect(((fetchFn.mock.calls[0]![1].body as FormData).get("file") as File).name).toBe("vocal.ogg");
  });

  it("erreur HTTP : IntakeUnavailableError", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response("oups", { status: 500 }));
    await expect(transcribeAudio(new Blob(["x"]), fetchFn)).rejects.toBeInstanceOf(IntakeUnavailableError);
  });

  it("clé absente : IntakeUnavailableError, sans appel", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "");
    const fetchFn = vi.fn();
    await expect(transcribeAudio(new Blob(["x"]), fetchFn)).rejects.toBeInstanceOf(IntakeUnavailableError);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("réponse sans texte : IntakeUnavailableError", async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({})));
    await expect(transcribeAudio(new Blob(["x"]), fetchFn)).rejects.toBeInstanceOf(IntakeUnavailableError);
  });
});
