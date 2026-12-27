"use client";

import { quoteMessage, smsLink, whatsappLink, type MessageLang } from "@relais/shared";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/form";
import { createQuoteAction } from "./actions";

type Props = {
  bookingId: string;
  phone: string | null;
  name: string;
  pickupAt: string;
  /** Lien créé et encore valable ; transmission non vérifiée. */
  openUntil: string | null;
  previous?: "expired" | "revoked";
  email?: string | null;
};

const until = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Envoyer le devis au client depuis son propre téléphone (WhatsApp, SMS ou e-mail), avec le lien d'acceptation. */
export function QuoteSender({ bookingId, phone, name, pickupAt, openUntil, previous, email }: Props) {
  const [state, action] = useActionState(createQuoteAction, null);
  const [lang, setLang] = useState<MessageLang>("fr");
  const [copied, setCopied] = useState(false);
  const ready = state && "url" in state ? state : null;
  const text = ready ? quoteMessage(lang, { lastName: name, company: ready.company, pickupAt: new Date(pickupAt), url: ready.url }) : "";

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-display text-lg font-bold">Devis</h2>
      {!ready && (
        <>
          <p className="text-sm text-muted">
            {openUntil
              ? `Un lien a été créé et reste valable jusqu'au ${until(openUntil)}. L’envoi n’est pas vérifié. En créer un nouveau désactive l’ancien.`
              : previous==="expired"?"Le précédent lien a expiré. Vérifie le dossier avant d’en créer un nouveau.":previous==="revoked"?"Le précédent lien a été révoqué. Vérifie le dossier avant d’en créer un nouveau.":"Tu peux créer un lien pour que le client voie le prix et accepte en ligne. Il reste valable 48 h, jamais après l’heure de la course. Rien n’est envoyé automatiquement."}
          </p>
          <form action={action} className="flex flex-col gap-2">
            <input type="hidden" name="bookingId" value={bookingId} />
            <SubmitButton pending="Création du lien…">{openUntil ? "Créer un nouveau lien" : "Créer le lien du devis"}</SubmitButton>
          </form>
          {state && "error" in state && (
            <p role="alert" className="text-sm font-semibold text-ink">
              {state.error}
            </p>
          )}
        </>
      )}
      {ready && (
        <>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted">Valable jusqu&apos;au {until(ready.expiresAt)}</span>
            <div role="group" aria-label="Langue" className="flex gap-1 rounded-xl bg-sunken p-1">
              {(["fr", "en"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-9 min-w-11 rounded-lg text-sm font-semibold ${lang === l ? "bg-raised" : ""}`}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className="break-words rounded-xl bg-brand-soft p-3">{text}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {phone && (
              <>
                <a href={whatsappLink(phone, text)} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
                  Ouvrir dans WhatsApp
                </a>
                <a href={smsLink(phone, text)} className="flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold">
                  Ouvrir le SMS
                </a>
              </>
            )}
            <a
              href={`mailto:${email&&/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(email)?encodeURIComponent(email):""}?subject=${encodeURIComponent(lang === "fr" ? "Votre devis" : "Your quote")}&body=${encodeURIComponent(text)}`}
              className="flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold"
            >
              Ouvrir l’e-mail
            </a>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(ready.url).then(() => setCopied(true), () => setCopied(false))}
              className="min-h-12 rounded-xl border border-line px-4 font-semibold"
            >
              {copied ? "Lien copié" : "Copier le lien"}
            </button>
          </div>
          <p className="text-xs text-muted">Rien n’est envoyé automatiquement. Ce lien n&apos;est affiché qu&apos;une fois. Si tu le perds, crée-en un nouveau.</p>
        </>
      )}
    </section>
  );
}
