/**
 * Coller une demande : texte, capture d'écran ou vocal → brouillon de course à vérifier.
 * Réservé aux chauffeurs connectés. Aucune course n'est créée ici, et le contenu collé
 * n'est ni stocké ni journalisé.
 */
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { IntakeFormatError } from "@relais/shared";
import { getCurrentUser, NoDriverProfileError, NotSignedInError, requireDriverId } from "@/lib/auth";
import { extractDraft, IntakeUnavailableError, type IntakeInput } from "@/lib/intake/extract";
import { extractMistralDraft, isMistralIntakeAvailable } from "@/lib/intake/extract-mistral";
import { findClientByPhone } from "@/lib/intake/match-client";
import { transcribeAudio } from "@/lib/intake/transcribe";
import { allowIntake } from "@/lib/rate-limit";

const MB = 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const AUDIO_TYPES = ["audio/ogg", "audio/opus", "audio/mpeg", "audio/mp4", "audio/webm"];
const MAX_TEXT = 4000;

const fail = (status: number, erreur: string) => NextResponse.json({ erreur }, { status });
const BAD_INPUT = "Colle un texte, une capture ou un vocal.";
const TOO_BIG = "Fichier trop lourd : 4 Mo maximum pour une image ou un vocal.";
const TOO_MANY = "Trop de lectures automatiques. Réessaie dans quelques minutes ou saisis la course à la main.";
const UNAVAILABLE = "Lecture automatique indisponible. Remplis la course à la main.";

function client(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new IntakeUnavailableError();
  return new Anthropic({ apiKey, maxRetries: 0 });
}

const baseType = (t: string) => t.split(";")[0]!.trim().toLowerCase();

export async function POST(req: Request) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch (e) {
    if (e instanceof NotSignedInError) return fail(401, "Connecte-toi pour coller une demande.");
    if (e instanceof NoDriverProfileError) return fail(403, "Termine ton inscription pour coller une demande.");
    throw e;
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, BAD_INPUT);
  }
  const text = form.get("text");
  const image = form.get("image");
  const audio = form.get("audio");
  const given = [text, image, audio].filter((v) => v !== null);
  if (given.length !== 1) return fail(400, BAD_INPUT);

  try {
    let input: IntakeInput | null = null;
    let vocal: Blob | null = null;
    if (typeof text === "string") {
      if (!text.trim() || text.length > MAX_TEXT) return fail(400, BAD_INPUT);
      input = { text };
    } else if (image instanceof Blob) {
      const type = baseType(image.type) as (typeof IMAGE_TYPES)[number];
      if (!IMAGE_TYPES.includes(type)) return fail(400, BAD_INPUT);
      if (image.size > 4 * MB) return fail(413, TOO_BIG);
      input = { image: { mediaType: type, base64: Buffer.from(await image.arrayBuffer()).toString("base64") } };
    } else if (audio instanceof Blob) {
      if (!AUDIO_TYPES.includes(baseType(audio.type))) return fail(400, BAD_INPUT);
      if (audio.size > 4 * MB) return fail(413, TOO_BIG);
      vocal = audio;
    } else {
      return fail(400, BAD_INPUT);
    }

    const mistral = isMistralIntakeAvailable(process.env);
    const provider = mistral ? null : client();
    // Le repli pilote ne transmet que du texte issu d'un compte chauffeur vérifié.
    if (mistral) {
      if (input?.image) return fail(502, UNAVAILABLE);
      const user = await getCurrentUser();
      if (!user || user.id !== driverId || (!user.emailVerified && !user.verifiedPhone)) {
        return fail(403, "Vérifie ton adresse e-mail ou ton numéro de téléphone pour utiliser la lecture automatique.");
      }
    }
    if (!allowIntake(driverId)) return fail(429, TOO_MANY);
    if (vocal) input = { text: await transcribeAudio(vocal) };
    if (!input) return fail(400, BAD_INPUT);
    const draft = provider
      ? await extractDraft(input, new Date(), provider)
      : await extractMistralDraft(input.text ?? "", new Date());
    const matched = draft.clientPhone ? await findClientByPhone(driverId, draft.clientPhone) : null;
    return NextResponse.json({ draft, client: matched });
  } catch (e) {
    if (e instanceof IntakeUnavailableError || e instanceof IntakeFormatError) {
      console.error("[demandes] lecture automatique indisponible :", (e as Error).name);
      return fail(502, UNAVAILABLE);
    }
    throw e;
  }
}
