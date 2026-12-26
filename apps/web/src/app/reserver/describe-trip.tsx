"use client";

import { finishDialogue, nextQuestion, seatRequestSummary, startDialogue, type ReservationDialogue, type RideDraft } from "@relais/shared";
import { GuidedQuestion } from "./guided-question";
import { useRef, useState } from "react";
import { btn } from "@/components/ui";

/** Ce qui a été compris, et ce qu'il reste à indiquer. Les adresses sont toujours à choisir dans la liste. */
export function tripMessage(d: RideDraft): string {
  if (!d.isRideRequest) return "Nous n’avons pas reconnu de trajet. Indiquez un départ, une arrivée et une heure, ou remplissez les champs ci-dessous.";
  const missing = [!d.pickupAddress && "le départ", !d.dropoffAddress && "l’arrivée", !d.pickupAt && "l’heure de prise en charge"].filter((x): x is string => !!x);
  const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} et ${missing.at(-1)}` : missing[0];
  return [
    d.pickupAddress || d.dropoffAddress ? "Touchez chaque adresse pour choisir la bonne dans la liste." : "",
    list ? `Il manque ${list}.` : "Vérifiez aussi la date et l’heure.",
    Object.keys(d.options).length || d.optionChoices.length ? "Vous choisirez les options, comme un siège enfant, à la dernière étape." : "",
    d.notes?.includes("retour") ? "Faites une deuxième demande pour le retour." : "",
  ].filter(Boolean).join(" ");
}

/** Les réponses restent dans cet onglet jusqu'à la relecture. Aucun message ni réservation n'est créé ici. */
export function DescribeTrip({ onDraft }: { onDraft: (d: RideDraft) => void }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogue,setDialogue] = useState<ReservationDialogue|null>(null);
  const box = useRef<HTMLDetailsElement>(null);
  const question = dialogue ? nextQuestion(dialogue,new Date()) : null;
  const reviewed = dialogue ? finishDialogue(dialogue,new Date()) : null;

  async function begin() {
    setBusy(true);setMessage("");
    try {
      const { readRideText } = await import("@/lib/intake/browser");
      const d = readRideText(text, new Date());
      setDialogue(startDialogue(d));
    } catch {
      setMessage("La lecture n’a pas fonctionné. Vous pouvez remplir les champs ci-dessous.");
    } finally { setBusy(false); }
  }
  function apply() {
    if(!dialogue)return;
    const d=finishDialogue(dialogue,new Date());
    if(!d){setMessage("L’heure doit être vérifiée de nouveau.");return;}
    onDraft(d);setDialogue(null);setText("");
    setMessage("Brouillon repris dans le formulaire. Choisissez les adresses exactes dans la liste, puis vérifiez le prix et les options. Aucune course n’a été envoyée.");
    if(box.current)box.current.open=false;
  }

  return <div className="grid gap-3">
    <details ref={box} className="rounded-2xl border border-line bg-raised px-4">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 font-semibold"><span>Assistant de réservation</span><span className="rounded-full bg-brand-soft px-3 py-1 text-xs text-brand">Guidé</span></summary>
      <div className="grid gap-3 pb-4">
        {!dialogue?<><p className="text-sm text-muted">Bonjour ! Décrivez votre trajet, ou commencez directement. Je vous poserai les questions manquantes.</p>
          <label htmlFor="describe" className="text-sm font-medium text-muted">Votre trajet en une phrase (facultatif)</label>
          <textarea id="describe" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Demain à 14h30, de la gare de Nantes à La Baule, 2 personnes et 3 valises" className="w-full resize-y rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand"/>
          <button type="button" disabled={busy} onClick={()=>void begin()} className={btn.primary}>{busy?"Lecture…":"Commencer avec l’assistant"}</button>
          <p className="text-xs text-muted">Vous pouvez dicter avec le micro de votre clavier. La lecture se fait sur votre appareil, sans service IA externe.</p></>:
          <>
            {question && <GuidedQuestion key={question} state={dialogue} field={question} onAnswer={setDialogue}/>}
            {reviewed && <section className="grid gap-3 rounded-xl bg-brand-soft p-4" aria-label="Récapitulatif du brouillon">
              <h3 className="text-lg font-semibold">Votre trajet, à vérifier</h3>
              <dl className="grid gap-2 text-sm"><div><dt className="text-muted">Départ</dt><dd className="font-semibold">{reviewed.pickupAddress}</dd></div><div><dt className="text-muted">Arrivée</dt><dd className="font-semibold">{reviewed.dropoffAddress}</dd></div><div><dt className="text-muted">Date et heure de Paris</dt><dd>{reviewed.pickupAt?.replace("T"," à ")}</dd></div><div><dt className="text-muted">Passagers et bagages</dt><dd>{reviewed.passengers} passager(s) · {reviewed.luggage} bagage(s)</dd></div></dl>
              <p className="text-sm">{seatRequestSummary(reviewed)}</p>
              {(reviewed.flightNumber||reviewed.trainNumber)&&<p className="text-sm">Référence lue : {reviewed.flightNumber??reviewed.trainNumber} (à vérifier)</p>}
              {reviewed.notes&&<p className="text-sm">{reviewed.notes}</p>}
              <p className="text-xs text-muted">Ce brouillon ne confirme ni prix ni disponibilité.</p>
              <button type="button" className={btn.primary} onClick={apply}>Reprendre dans le formulaire</button>
            </section>}
            <button type="button" className={btn.quiet} onClick={()=>{setDialogue(null);setMessage("");}}>Recommencer ou utiliser le formulaire</button>
          </>}
      </div>
    </details>
    {message && <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm">{message}</p>}
  </div>;
}
