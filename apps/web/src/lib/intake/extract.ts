/**
 * Lecture d'une demande collée (texte ou capture d'écran) par l'IA.
 * Le contenu collé n'est ni stocké ni journalisé ; les erreurs ne le reprennent jamais.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { normalizeDraft, RAW_DRAFT_JSON_SCHEMA, type RideDraft } from "@relais/shared";
import { buildSystemPrompt } from "./prompt";

export { buildSystemPrompt } from "./prompt";

export type IntakeInput = {
  text?: string;
  image?: { mediaType: "image/png" | "image/jpeg" | "image/webp"; base64: string };
};

export class IntakeUnavailableError extends Error {
  constructor() {
    super("Lecture automatique indisponible");
    this.name = "IntakeUnavailableError";
  }
}

export const INTAKE_MODEL = "claude-haiku-5-5";
const TOOL_NAME = "remplir_course";

type MessagesClient = { messages: Pick<Anthropic["messages"], "create"> };

export async function extractDraft(input: IntakeInput, now: Date, client: MessagesClient): Promise<RideDraft> {
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.image) {
    content.push({ type: "image", source: { type: "base64", media_type: input.image.mediaType, data: input.image.base64 } });
  }
  if (input.text?.trim()) content.push({ type: "text", text: input.text });
  if (content.length === 0) throw new RangeError("Demande vide");
  if (!input.text?.trim()) content.push({ type: "text", text: "Voici la capture d'écran du message du client." });

  let reply: Anthropic.Message;
  try {
    reply = (await client.messages.create({
      model: process.env.ANTHROPIC_INTAKE_MODEL?.trim() || INTAKE_MODEL,
      max_tokens: 1024,
      system: buildSystemPrompt(now),
      tools: [
        {
          name: TOOL_NAME,
          description: "Remplit le brouillon de course à partir du message du client.",
          input_schema: RAW_DRAFT_JSON_SCHEMA as Anthropic.Tool.InputSchema,
        },
      ],
      tool_choice: { type: "tool", name: TOOL_NAME },
      messages: [{ role: "user", content }],
    }, { timeout: 20_000, maxRetries: 0 })) as Anthropic.Message;
  } catch {
    throw new IntakeUnavailableError();
  }

  const block = reply.content.find((b) => b.type === "tool_use" && b.name === TOOL_NAME);
  if (!block || block.type !== "tool_use") throw new IntakeUnavailableError();
  return normalizeDraft(block.input, now);
}
