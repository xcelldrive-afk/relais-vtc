"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/form";
import { subscriptionLinks } from "@/lib/calendar/links";
import { createFeedAction, revokeFeedAction } from "./actions";

const when = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** Abonnement de l'agenda : créer le lien (montré une fois), le changer, le désactiver. */
export function FeedPanel({ state }: { state: { createdAt: string; lastReadAt: string | null } | null }) {
  const [created, create] = useActionState(createFeedAction, null);
  const [copied, setCopied] = useState(false);
  const links = created?.url ? subscriptionLinks(created.url) : null;

  return (
    <section aria-labelledby="sync" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 id="sync" className="font-display text-lg font-bold">Synchroniser avec ton calendrier</h2>
      <p className="text-sm text-muted">
        Ajoute une fois ton lien dans Google Agenda ou le calendrier de ton téléphone : tes courses y apparaissent et se mettent à jour
        toutes seules (en général en quelques heures). Le calendrier ne reçoit ni téléphone, ni prix.
      </p>

      {links ? (
        <div className="flex flex-col gap-3 rounded-xl border border-brand bg-brand-soft p-3">
          <p className="text-sm font-semibold">Ton lien est prêt. Il ne sera plus affiché : ajoute-le maintenant.</p>
          <label htmlFor="feed-url" className="sr-only">Lien de ton agenda</label>
          <input id="feed-url" readOnly value={links.https} onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button type="button" className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold"
              onClick={() => navigator.clipboard?.writeText(links.https).then(() => setCopied(true), () => setCopied(false))}>
              {copied ? "Lien copié" : "Copier le lien"}
            </button>
            <a href={links.google} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink">
              Ajouter à Google Agenda
            </a>
            <a href={links.webcal} className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
              iPhone, Mac, Outlook
            </a>
          </div>
          <p className="text-xs text-muted">
            Garde ce lien pour toi : quiconque l&apos;a voit tes courses. Si tu l&apos;as partagé par erreur, crée un nouveau lien.
          </p>
        </div>
      ) : state ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            Lien actif depuis le {when(state.createdAt)}.{" "}
            {state.lastReadAt ? `Dernière lecture par ton calendrier : ${when(state.lastReadAt)}.` : "Ton calendrier ne l'a pas encore lu."}
          </p>
          <details className="rounded-xl border border-line p-3">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Changer ou désactiver le lien</summary>
            <p className="py-2 text-sm text-muted">Un nouveau lien remplace l&apos;ancien, qui cesse de marcher : il faudra le rajouter dans ton calendrier.</p>
            <div className="flex flex-wrap gap-2">
              <form action={create}>
                <SubmitButton pending="Création…">Créer un nouveau lien</SubmitButton>
              </form>
              <form action={revokeFeedAction}>
                <button type="submit" className="min-h-12 rounded-xl border border-line bg-raised px-4 font-semibold">Désactiver</button>
              </form>
            </div>
          </details>
        </div>
      ) : (
        <form action={create}>
          <SubmitButton pending="Création…">Créer mon lien d&apos;agenda</SubmitButton>
        </form>
      )}
      {created?.error && <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm">{created.error}</p>}
    </section>
  );
}
