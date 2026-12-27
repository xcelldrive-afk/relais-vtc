/**
 * Messages prêts à envoyer au client, depuis le téléphone du chauffeur (WhatsApp ou SMS).
 * Vouvoiement côté client. Heures en heure de Paris.
 */

export type MessageStep = "confirm" | "en_route" | "arrived" | "late" | "done" | "unavailable";
export type MessageLang = "fr" | "en";

export type MessageContext = {
  civility: "M." | "Mme" | null;
  lastName: string;
  pickupAddress: string;
  pickupAt: Date;
  etaAt?: Date;
  vehicleLabel: string;
  trackingUrl?: string;
  invoiceUrl?: string;
  /** Lien pour laisser un avis (fiche Google du chauffeur ou avis vérifié). */
  reviewUrl?: string;
  delayMin?: number;
  welcomeSign?: boolean;
};

export const DEFAULT_TEMPLATES: Record<MessageLang, Record<MessageStep, string>> = {
  fr: {
    confirm: "Bonjour {salutation}, votre course est confirmée pour {heure} à {lieu}. Votre chauffeur : {vehicule}.{suivi}",
    en_route: "Bonjour {salutation}, je suis en route. Arrivée prévue à {eta} à {lieu}.{suivi}",
    arrived: "Je suis sur place à {lieu}, {vehicule}.{pancarte}",
    late: "Bonjour {salutation}, j'aurai environ {retard} minutes de retard à cause de la circulation. Toutes mes excuses.",
    done: "Merci pour votre confiance, {salutation}.{facture}{avis} À bientôt !",
    unavailable: "Bonjour {salutation}, je suis désolé : je ne suis pas disponible pour votre course du {jour} à {heure}. Merci d'avoir pensé à moi.",
  },
  en: {
    confirm: "Hello {salutation}, your ride is confirmed for {heure} at {lieu}. Your car: {vehicule}.{suivi}",
    en_route: "Hello {salutation}, I'm on my way. I'll be at {lieu} at {eta}.{suivi}",
    arrived: "I'm here at {lieu}, {vehicule}.{pancarte}",
    late: "Hello {salutation}, I'll be about {retard} minutes late because of traffic. My apologies.",
    done: "Thank you for riding with me, {salutation}.{facture}{avis} See you soon!",
    unavailable: "Hello {salutation}, I'm sorry: I'm not available for your ride on {jour} at {heure}. Thank you for thinking of me.",
  },
};

/** Repères utilisables dans un message personnalisé, avec leur explication pour le chauffeur. */
export const MESSAGE_PLACEHOLDERS = {
  salutation: "Madame Durand",
  heure: "heure de prise en charge",
  jour: "jour de la course",
  eta: "heure d'arrivée prévue",
  lieu: "adresse de départ",
  vehicule: "ton véhicule",
  retard: "minutes de retard",
  suivi: "phrase avec le lien de suivi",
  pancarte: "phrase sur la pancarte",
  facture: "phrase avec le lien de la facture",
  avis: "phrase avec le lien pour laisser un avis",
} as const;

export const MESSAGE_STEPS: readonly MessageStep[] = ["confirm", "en_route", "arrived", "late", "done", "unavailable"];
export const TEMPLATE_MAX = 600;

export type TemplateCheck = { ok: true; body: string } | { ok: false; reason: "empty" | "too_long" | "unknown"; detail?: string };

export function validateTemplate(input: string): TemplateCheck {
  const body = input.trim();
  if (body === "") return { ok: false, reason: "empty" };
  if (body.length > TEMPLATE_MAX) return { ok: false, reason: "too_long" };
  for (const m of body.matchAll(/\{(\w+)\}/g)) {
    if (!(m[1]! in MESSAGE_PLACEHOLDERS)) return { ok: false, reason: "unknown", detail: m[0] };
  }
  return { ok: true, body };
}

const EXTRAS: Record<MessageLang, { suivi: string; pancarte: string; facture: string; avis: string }> = {
  fr: {
    suivi: " Suivez votre course ici : {url}",
    pancarte: " Je vous attends avec une pancarte à votre nom.",
    facture: " Votre facture est ici : {url}.",
    avis: " Votre avis m'aide beaucoup : {url}",
  },
  en: {
    suivi: " Track your ride here: {url}",
    pancarte: " I'm waiting with a sign with your name.",
    facture: " Your invoice: {url}.",
    avis: " Your review helps me a lot: {url}",
  },
};

function parisClock(d: Date): { h: number; m: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(d);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { h: v("hour"), m: v("minute") };
}

function formatTime(d: Date, lang: MessageLang): string {
  const { h, m } = parisClock(d);
  const mm = String(m).padStart(2, "0");
  if (lang === "fr") return `${String(h).padStart(2, "0")}:${mm}`;
  return `${h % 12 || 12}:${mm} ${h < 12 ? "am" : "pm"}`;
}

function salutation(ctx: MessageContext, lang: MessageLang): string {
  if (!ctx.civility) return ctx.lastName;
  const titles = lang === "fr" ? { "M.": "Monsieur", Mme: "Madame" } : { "M.": "Mr", Mme: "Mrs" };
  return `${titles[ctx.civility]} ${ctx.lastName}`;
}

export function renderMessage(
  step: MessageStep,
  lang: MessageLang,
  ctx: MessageContext,
  custom?: Partial<Record<MessageStep, string>>,
): string {
  const extras = EXTRAS[lang];
  const vars: Record<string, string> = {
    salutation: salutation(ctx, lang),
    heure: formatTime(ctx.pickupAt, lang),
    jour: formatDay(ctx.pickupAt),
    eta: formatTime(ctx.etaAt ?? ctx.pickupAt, lang),
    lieu: ctx.pickupAddress,
    vehicule: ctx.vehicleLabel,
    retard: String(ctx.delayMin ?? ""),
    suivi: ctx.trackingUrl ? extras.suivi.replace("{url}", ctx.trackingUrl) : "",
    pancarte: ctx.welcomeSign ? extras.pancarte : "",
    facture: ctx.invoiceUrl ? extras.facture.replace("{url}", ctx.invoiceUrl) : "",
    avis: ctx.reviewUrl ? extras.avis.replace("{url}", ctx.reviewUrl) : "",
  };
  const template = custom?.[step] ?? DEFAULT_TEMPLATES[lang][step];
  return template.replace(/\{(\w+)\}/g, (all, name: string) => vars[name] ?? all);
}

/** Lien qui ouvre WhatsApp sur la conversation du client, message pré-rempli. */
export function whatsappLink(phoneE164: string, text: string): string {
  return `https://wa.me/${phoneE164.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

/** Lien qui ouvre l'appli SMS, message pré-rempli. */
export function smsLink(phoneE164: string, text: string): string {
  return `sms:${phoneE164}?body=${encodeURIComponent(text)}`;
}

export type QuoteMessageContext = { lastName: string; company: string; pickupAt: Date; url: string };

function formatDay(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);
}

/** Message d'envoi du devis au client, avec le lien (vouvoiement). */
export function quoteMessage(lang: MessageLang, ctx: QuoteMessageContext): string {
  const day = formatDay(ctx.pickupAt);
  const time = formatTime(ctx.pickupAt, lang);
  return lang === "fr"
    ? `Bonjour ${ctx.lastName}, voici votre devis ${ctx.company} pour la course du ${day} à ${time} : ${ctx.url}`
    : `Hello ${ctx.lastName}, here is your quote from ${ctx.company} for your ride on ${day} at ${time}: ${ctx.url}`;
}
