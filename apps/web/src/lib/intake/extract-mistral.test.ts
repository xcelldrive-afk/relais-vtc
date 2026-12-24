import { beforeEach, describe, expect, it, vi } from "vitest";
import { RAW_DRAFT_JSON_SCHEMA } from "@relais/shared";
import { extractMistralDraft, MISTRAL_INTAKE_MODEL } from "./extract-mistral";
import { IntakeUnavailableError } from "./extract";

const now = new Date("2026-12-24T11:00:00Z");
const fetchMock = vi.fn<typeof fetch>();
const reply = (content: unknown, finish_reason = "stop") => Response.json({
  choices: [{ finish_reason, message: { content } }],
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("MISTRAL_API_KEY", "synthetic-key");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  vi.stubEnv("RELAIS_PILOT_MISTRAL_INTAKE", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "release/pilote-chauffeurs-v1");
});
describe("extractMistralDraft", () => {
  it("uses a strictly structured request and normalizes synthetic data", async () => {
    fetchMock.mockResolvedValue(reply(JSON.stringify({ isRideRequest: true, passengers: 13, pickupAddress: "Gare fictive" })));
    const result = await extractMistralDraft("Course fictive", now, fetchMock);
    expect(result.pickupAddress).toBe("Gare fictive");
    expect(result.passengers).toBeNull();
    expect(result.uncertain).toContain("passengers");
    const [url, req] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
    expect(req?.headers).toMatchObject({ Authorization: "Bearer synthetic-key" });
    expect(req?.cache).toBe("no-store");
    expect(req?.redirect).toBe("error");
    expect(JSON.parse(req!.body as string)).toMatchObject({
      model: MISTRAL_INTAKE_MODEL, max_tokens: 1024, temperature: 0,
      response_format: { type: "json_schema", json_schema: {
        name: "remplir_course", strict: true, schema: RAW_DRAFT_JSON_SCHEMA,
      } },
      messages: [
        { role: "system", content: expect.stringContaining("JSON") },
        { role: "user", content: "Course fictive" },
      ],
    });
  });
  it.each([null, "{", "{}", JSON.stringify({ isRideRequest: "yes" })])("rejects malformed or invalid results", async (content) => {
    fetchMock.mockResolvedValue(reply(content));
    await expect(extractMistralDraft("Fictif", now, fetchMock)).rejects.toThrow();
  });
  it("rejects a truncated response even if its JSON appears valid", async () => {
    fetchMock.mockResolvedValue(reply('{"isRideRequest":false}', "length"));
    await expect(extractMistralDraft("Fictif", now, fetchMock)).rejects.toBeInstanceOf(IntakeUnavailableError);
  });
  it("never retries an unavailable service", async () => {
    fetchMock.mockResolvedValue(new Response("secret error text", { status: 429 }));
    await expect(extractMistralDraft("Fictif", now, fetchMock)).rejects.toBeInstanceOf(IntakeUnavailableError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each(["", "a".repeat(4001)])("does not send invalid input", async (input) => {
    await expect(extractMistralDraft(input, now, fetchMock)).rejects.toBeInstanceOf(IntakeUnavailableError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("does not send requests if the pilot flag isn't explicitly enabled", async () => {
    vi.stubEnv("RELAIS_PILOT_MISTRAL_INTAKE", "");
    await expect(extractMistralDraft("Fictif", now, fetchMock)).rejects.toBeInstanceOf(IntakeUnavailableError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
