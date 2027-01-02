"use client";

import { formatEuros } from "@relais/shared";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import type { Alternative } from "@/lib/unanswered";
import { listAlternativesAction, switchDriverAction, type AlternativesState } from "./switch-actions";

/** Demande sans réponse, ou course que le chauffeur ne peut plus faire : appeler le chauffeur, ou voir le prix des autres pour le même trajet. */
export function Unanswered({ token, company, phone, switchable, relay = false }: { token: string; company: string; phone: string | null; switchable: boolean; relay?: boolean }) {
  const [list, setList] = useState<AlternativesState>(null);
  const [chosen, setChosen] = useState<Alternative | null>(null);
  const [loading, load] = useTransition();
  const drivers = list && "drivers" in list ? list.drivers : null;
  return (
    <section aria-labelledby="sans-reponse" className="grid gap-4 rounded-2xl border border-line bg-raised p-5 sm:p-6">
      <div>
        <h2 id="sans-reponse" className="text-xl">{relay ? "Aucun collègue n’a encore pris votre course" : <>{company} n&apos;a pas encore répondu</>}</h2>
        <p className="mt-2 text-sm text-muted">{relay ? "La recherche continue." : "Votre demande reste valable."} {switchable ? "Vous pouvez l'appeler, ou choisir un autre chauffeur pour le même trajet." : "Appelez-le pour confirmer votre trajet."}</p>
      </div>
      {!drivers && <div className="grid gap-2 sm:grid-cols-2">
        {switchable && <button type="button" disabled={loading} onClick={() => load(async () => setList(await listAlternativesAction(token)))} className={btn.primary}>{loading ? "Calcul des prix…" : "Voir d'autres chauffeurs"}</button>}
        {phone && <a href={`tel:${phone}`} className={switchable ? btn.secondary : btn.primary}>Appeler {company}</a>}
      </div>}
      {list && "error" in list && <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">{list.error}</p>}
      {drivers?.length === 0 && <div role="status" className="grid gap-3">
        <p className="rounded-xl bg-sunken p-3 text-sm">Aucun autre chauffeur n&apos;est disponible pour ce trajet pour le moment.</p>
        {phone && <a href={`tel:${phone}`} className={btn.primary}>Appeler {company}</a>}
      </div>}
      {!!drivers?.length && !chosen && <ul className="divide-y divide-hairline border-y border-hairline">
        {drivers.map((d) => (
          <li key={d.slug} className="flex items-center gap-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{d.company}</p>
              <p className="text-sm text-muted">{[d.vehicle, d.seats && `${d.seats} places`].filter(Boolean).join(", ") || d.city}</p>
              <p className="text-sm text-muted">{d.instant ? "Confirmation immédiate" : "Réponse du chauffeur"}</p>
            </div>
            <strong className="font-display text-xl font-medium tabular-nums">{formatEuros(d.cents)}</strong>
            <button type="button" onClick={() => setChosen(d)} aria-label={`Choisir ${d.company}`} className={btn.secondary}>Choisir</button>
          </li>
        ))}
      </ul>}
      {chosen && <Confirm key={chosen.slug} token={token} company={company} driver={chosen} back={() => setChosen(null)} />}
    </section>
  );
}

function Confirm({ token, company, driver, back }: { token: string; company: string; driver: Alternative; back: () => void }) {
  const [state, action, sending] = useActionState(switchDriverAction.bind(null, token), null);
  const cents = state?.cents ?? driver.cents, sent = useRef(false);
  // Le nouveau suivi remplace celui-ci sur le même écran : on remonte pour montrer son état.
  useEffect(() => { sent.current = sending; }, [sending]);
  useEffect(() => () => { if (sent.current) window.scrollTo(0, 0); }, []);
  return (
    <form action={action} className="grid gap-3 rounded-xl bg-sunken p-4">
      <input type="hidden" name="slug" value={driver.slug} />
      <input type="hidden" name="cents" value={cents} />
      <p className="flex items-baseline justify-between gap-4"><span className="min-w-0 break-words font-medium">{driver.company}</span><strong className="font-display text-2xl font-medium tabular-nums">{formatEuros(cents)}</strong></p>
      <p className="text-sm text-muted">Même trajet, même heure. Votre {driver.instant ? "réservation avec" : "demande à"} {company} sera annulée. {driver.instant ? `${driver.company} est libre : votre course est confirmée dès l’envoi.` : `${driver.company} devra confirmer la course.`}</p>
      <FormMessage state={state} />
      <SubmitButton pending="Envoi…">{driver.instant ? "Réserver ce chauffeur" : "Envoyer ma demande"}</SubmitButton>
      <button type="button" disabled={sending} onClick={back} className={btn.quiet}>Revenir à la liste</button>
    </form>
  );
}
