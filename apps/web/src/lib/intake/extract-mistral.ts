/** Repli texte du pilote, sans nouvelle tentative ni journalisation du contenu. */
import { normalizeDraft, RAW_DRAFT_JSON_SCHEMA, type RideDraft } from "@relais/shared";
import { PILOT_BRANCH } from "../pilot-config";
import { IntakeUnavailableError } from "./extract";
import { buildSystemPrompt } from "./prompt";

export const MISTRAL_INTAKE_MODEL = "mistral-small-2603";
const URL = "https://api.mistral.ai/v1/chat/completions";

export function isMistralIntakeAvailable(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "preview"
    && env.VERCEL_GIT_COMMIT_REF === PILOT_BRANCH
    && env.RELAIS_PILOT_MISTRAL_INTAKE === "1"
    && !env.ANTHROPIC_API_KEY?.trim()
    && Boolean(env.MISTRAL_API_KEY?.trim());
}

/** Requiert un texte borné ; les captures restent réservées au fournisseur existant. */
export async function extractMistralDraft(text: string, now: Date, fetchFn: typeof fetch = fetch): Promise<RideDraft> {
  const key = process.env.MISTRAL_API_KEY?.trim();
  if (!isMistralIntakeAvailable(process.env) || !key || !text.trim() || text.length > 4000) {
    throw new IntakeUnavailableError();
  }
  let raw: unknown;
  try {
    const response = await fetchFn(URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
      redirect: "error",
      body: JSON.stringify({
        model: MISTRAL_INTAKE_MODEL,
        temperature: 0,
        max_tokens: 1024,
        response_format: {
          type: "json_schema",
          json_schema: { name: "remplir_course", strict: true, schema: RAW_DRAFT_JSON_SCHEMA },
        },
        messages: [
          { role: "system", content: buildSystemPrompt(now) + "\nRenvoie uniquement l'objet JSON du brouillon selon le schéma, sans appeler d'outil. Omet les champs inconnus." },
          { role: "user", content: text },
        ],
      }),
    });
    if (!response.ok) throw new IntakeUnavailableError();
    const result = await response.json() as { choices?: { finish_reason?: unknown; message?: { content?: unknown } }[] };
    const choice = result.choices?.[0];
    const content = choice?.message?.content;
    if (choice?.finish_reason !== "stop" || typeof content !== "string" || !content.trim()) {
      throw new IntakeUnavailableError();
    }
    raw = JSON.parse(content);
  } catch {
    // Ne jamais transmettre le corps de réponse ou les erreurs du fournisseur au client / aux logs.
    throw new IntakeUnavailableError();
  }
  return normalizeDraft(raw, now);
}
