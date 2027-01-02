/**
 * Transcription d'un message vocal (Mistral, hébergement européen).
 * Le vocal n'est ni stocké ni journalisé.
 */
import { IntakeUnavailableError } from "./extract";

export const TRANSCRIBE_URL = "https://api.mistral.ai/v1/audio/transcriptions";
export const TRANSCRIBE_MODEL = "voxtral-mini-transcribe-3";

const EXTENSIONS: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/opus": "opus",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/webm": "webm",
};

export async function transcribeAudio(audio: Blob, fetchFn: typeof fetch = fetch): Promise<string> {
  const key = process.env.MISTRAL_API_KEY?.trim();
  if (!key) throw new IntakeUnavailableError();

  const body = new FormData();
  body.set("model", TRANSCRIBE_MODEL);
  body.set("language", "fr");
  const ext = EXTENSIONS[audio.type.split(";")[0]!.trim()];
  body.set("file", audio, ext ? `vocal.${ext}` : "vocal");

  let text: unknown;
  try {
    const res = await fetchFn(TRANSCRIBE_URL, { method: "POST", headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000), cache: "no-store", redirect: "error", body });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = ((await res.json()) as { text?: unknown }).text;
  } catch {
    throw new IntakeUnavailableError();
  }
  if (typeof text !== "string" || !text.trim()) throw new IntakeUnavailableError();
  return text.trim();
}
