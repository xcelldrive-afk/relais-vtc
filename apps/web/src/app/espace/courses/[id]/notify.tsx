"use client";

import { renderMessage, smsLink, whatsappLink, type MessageLang, type MessageStep } from "@relais/shared";
import type { Templates } from "@/lib/drivers/messages";
import Link from "next/link";
import { useState } from "react";

const STEPS: [MessageStep, string][] = [
  ["confirm", "Confirmation"],
  ["en_route", "Je suis en route"],
  ["arrived", "Je suis sur place"],
  ["late", "J'ai du retard"],
  ["done", "Course terminée"],
  ["unavailable", "Je ne suis pas disponible"],
];

type Props = { phone: string | null; name: string; pickupAddress: string; pickupAt: string; vehicleLabel: string; welcomeSign: boolean; trackingUrl: string | null; reviewUrl?: string | null; initialStep?: MessageStep; templates?: Templates };

/** Prévenir le client depuis son propre téléphone (WhatsApp ou SMS), message déjà écrit. */
export function Notify({ phone, name, pickupAddress, pickupAt, vehicleLabel, welcomeSign, trackingUrl, reviewUrl, initialStep = "confirm", templates }: Props) {
  const [step, setStep] = useState<MessageStep>(initialStep);
  const [lang, setLang] = useState<MessageLang>("fr");
  const [delay, setDelay] = useState(10);
  const text = renderMessage(step, lang, {
    civility: null,
    lastName: name,
    pickupAddress,
    pickupAt: new Date(pickupAt),
    vehicleLabel,
    delayMin: delay,
    welcomeSign,
    trackingUrl: trackingUrl ?? undefined,
    reviewUrl: reviewUrl ?? undefined,
  }, templates?.[lang]);
  const pill = (on: boolean) => `min-h-11 rounded-full px-4 text-sm font-medium ${on ? "bg-brand text-brand-ink" : "bg-sunken text-ink hover:bg-line"}`;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-raised p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg">Prévenir le client</h2>
        <Link href="/espace/messages" className="min-h-11 content-center text-sm font-semibold text-brand">Mes messages</Link>
      </div>
      <div role="group" aria-label="Message" className="flex flex-wrap gap-2">
        {STEPS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={step === id} onClick={() => setStep(id)} className={`${pill(step === id)} text-left`}>
            {label}
          </button>
        ))}
      </div>
      {step === "late" && (
        <div role="group" aria-label="Minutes de retard" className="grid grid-cols-3 gap-2">
          {[5, 10, 15].map((n) => (
            <button key={n} type="button" aria-pressed={delay === n} onClick={() => setDelay(n)} className={pill(delay === n)}>
              +{n} min
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-muted">Aperçu</span>
        <div role="group" aria-label="Langue" className="flex gap-1 rounded-xl bg-sunken p-1">
          {(["fr", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-9 min-w-11 rounded-lg text-sm font-semibold ${lang === l ? "bg-raised" : ""}`}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <p className="whitespace-pre-line [overflow-wrap:anywhere] rounded-xl rounded-tl-sm bg-brand-soft p-4 leading-relaxed">{text}</p>
      {trackingUrl && (
        <p className="text-xs text-muted">
          Le lien de suivi permet au client de voir l&apos;état de sa course et de l&apos;annuler gratuitement jusqu&apos;à 2 h avant.{" "}
          <a href={trackingUrl} target="_blank" rel="noreferrer" className="underline">Voir ce que voit le client</a>
        </p>
      )}
      {phone ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a href={whatsappLink(phone, text)} target="_blank" rel="noreferrer" className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
            Ouvrir dans WhatsApp
          </a>
          <a href={smsLink(phone, text)} className="flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold">
            Envoyer par SMS
          </a>
        </div>
      ) : (
        <p className="text-sm text-muted">Ajoute le téléphone du passager pour le prévenir.</p>
      )}
    </section>
  );
}
