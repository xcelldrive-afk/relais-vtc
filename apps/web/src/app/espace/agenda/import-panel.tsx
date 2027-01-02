"use client";

import { useActionState } from "react";
import { FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import { CALENDAR_SOURCES, type CalendarSource } from "@/lib/calendar/source";
import { linkCalendarAction, setCalendarBlockAction, unlinkCalendarAction } from "./import-actions";

type State = { source: CalendarSource; blockOnline: boolean; readAt: string | null; failing: boolean } | null;
const when = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const STEPS: [string, string][] = [
  ["Google Agenda, sur ordinateur", "Paramètres, ton agenda dans la colonne de gauche, « Intégrer l’agenda », puis copie « Adresse secrète au format iCal »."],
  ["Calendrier Apple", "Touche le (i) à côté du calendrier, active « Calendrier public », puis « Partager le lien ». Toute personne qui a ce lien peut lire ce calendrier : garde-le pour toi."],
  ["Outlook", "Paramètres, « Calendriers partagés », publie ton calendrier, puis copie le lien ICS."],
];

/** Rendez-vous privés : seulement les heures occupées, pour éviter les doubles réservations. */
export function ImportPanel({ state }: { state: State }) {
  const [result, action] = useActionState(linkCalendarAction, null);
  const form = (
    <form action={action} {...keepInput} className="grid gap-3">
      <label className="grid gap-1.5">
        <span className="text-sm font-semibold text-muted">Adresse iCal de ton agenda</span>
        {/* Adresse privée : jamais proposée par le navigateur sur un autre appareil. */}
        <input name="address" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={2000} placeholder="https://calendar.google.com/calendar/ical/…"
          className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft" />
      </label>
      <FormMessage state={result} />
      <SubmitButton pending="Lecture de l’agenda…">Relier mon agenda</SubmitButton>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">Où trouver cette adresse ?</summary>
        <dl className="grid gap-3 pb-2">{STEPS.map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl>
      </details>
    </form>
  );
  return (
    <section aria-labelledby="perso" className="flex flex-col gap-4 rounded-2xl border border-line bg-raised p-4">
      <div>
        <h2 id="perso" className="font-display text-lg font-bold">Mes rendez-vous privés</h2>
        <p className="text-sm text-muted">Relie ton agenda personnel : tu vois ici tes heures déjà prises et tu es averti avant d&apos;accepter une course au même moment. Relais VTC garde seulement les heures, jamais le titre, le lieu ou les invités. Personne d&apos;autre que toi ne voit ces heures.</p>
      </div>
      {state ? <>
        <p className="text-sm">{CALENDAR_SOURCES[state.source]} relié. {state.readAt && `Dernière lecture : ${when(state.readAt)}.`}</p>
        {state.failing && <p role="alert" className="rounded-xl bg-accent-soft p-3 text-sm">Cet agenda n&apos;est plus lisible. Copie de nouveau son adresse : elle a peut-être été réinitialisée.</p>}
        {result?.info && <FormMessage state={result} />}
        <form action={setCalendarBlockAction} className="grid gap-3 rounded-xl bg-sunken p-3">
          <input type="hidden" name="on" value={state.blockOnline ? "non" : "oui"} />
          <p className="text-sm">{state.blockOnline ? "À ces heures-là, ta page de réservation refuse les demandes et Relais VTC ne t’envoie pas de course." : "À ces heures-là, tu peux encore recevoir des demandes et des courses. Tu es seulement averti."}</p>
          <button type="submit" className={btn.secondary}>{state.blockOnline ? "Accepter ces demandes" : "Refuser ces demandes"}</button>
        </form>
        <details className="rounded-xl border border-line p-3">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Changer ou retirer cet agenda</summary>
          <div className="grid gap-4 pt-2">{form}<form action={unlinkCalendarAction}><button type="submit" className={`${btn.secondary} w-full`}>Retirer cet agenda</button></form></div>
        </details>
      </> : form}
    </section>
  );
}
