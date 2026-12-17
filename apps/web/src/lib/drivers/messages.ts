/**
 * Messages clients personnalisés du chauffeur (« Prévenir le client »). Sans message personnalisé,
 * le texte par défaut s'applique. Repères autorisés : MESSAGE_PLACEHOLDERS (paquet partagé).
 */
import { MESSAGE_STEPS, validateTemplate, type MessageLang, type MessageStep } from "@relais/shared";
import { withUser } from "@/lib/db";

export type Templates = Record<MessageLang, Partial<Record<MessageStep, string>>>;

export class TemplateInputError extends Error {
  constructor(public readonly reason: "empty" | "too_long" | "unknown" | "step", public readonly detail?: string) {
    super(`Message : ${reason}`);
    this.name = "TemplateInputError";
  }
}

const isLang = (v: string): v is MessageLang => v === "fr" || v === "en";
const isStep = (v: string): v is MessageStep => (MESSAGE_STEPS as readonly string[]).includes(v);

export async function getTemplates(driverId: string): Promise<Templates> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT lang, step, body FROM app.message_templates WHERE driver_id = ${driverId}`]);
  const out: Templates = { fr: {}, en: {} };
  for (const r of rows as { lang: string; step: string; body: string }[]) {
    if (isLang(r.lang) && isStep(r.step)) out[r.lang][r.step] = r.body;
  }
  return out;
}

export async function saveTemplate(driverId: string, lang: string, step: string, input: string): Promise<void> {
  if (!isLang(lang) || !isStep(step)) throw new TemplateInputError("step");
  const check = validateTemplate(input);
  if (!check.ok) throw new TemplateInputError(check.reason, check.detail);
  await withUser(driverId, (sql) => [
    sql`INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (${driverId}, ${lang}, ${step}, ${check.body})
        ON CONFLICT (driver_id, lang, step) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
  ]);
}

export async function resetTemplate(driverId: string, lang: string, step: string): Promise<void> {
  if (!isLang(lang) || !isStep(step)) throw new TemplateInputError("step");
  await withUser(driverId, (sql) => [sql`DELETE FROM app.message_templates WHERE lang = ${lang} AND step = ${step}`]);
}
