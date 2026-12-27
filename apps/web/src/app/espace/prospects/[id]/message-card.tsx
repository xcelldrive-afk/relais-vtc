"use client";

import { smsLink, whatsappLink } from "@relais/shared";
import { useState } from "react";

const btn = "flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold";

/** Message prêt à envoyer : copier, ou ouvrir la messagerie avec le texte déjà écrit. */
export function MessageCard({ title, subject, body, email, phone }: { title: string; subject: string; body: string; email: string | null; phone: string | null }) {
  const [copied, setCopied] = useState(false);
  const mailto = email ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : null;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-muted">Objet : {subject}</p>
      <p className="rounded-xl bg-sunken p-3 text-sm whitespace-pre-line">{body}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" className={btn} onClick={() => navigator.clipboard?.writeText(body).then(() => setCopied(true), () => setCopied(false))}>
          {copied ? "Copié" : "Copier"}
        </button>
        {mailto && (
          <a href={mailto} className={btn}>
            E-mail
          </a>
        )}
        {phone && (
          <a href={whatsappLink(phone, body)} target="_blank" rel="noreferrer" className={btn}>
            WhatsApp
          </a>
        )}
        {phone && (
          <a href={smsLink(phone, body)} className={btn}>
            SMS
          </a>
        )}
      </div>
    </section>
  );
}
