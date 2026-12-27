"use client";

import type { RideDraft } from "@relais/shared";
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

/** Réserver en écrivant ou en dictant : le message est lu sur le téléphone du client. Seules les adresses reconnues partent, vers la recherche d'adresses habituelle. */
export function DescribeTrip({ onDraft }: { onDraft: (d: RideDraft) => void }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);

  async function read() {
    setBusy(true);
    try {
      const { readRideText } = await import("@/lib/intake/browser");
      const d = readRideText(text, new Date());
      if (d.isRideRequest) {
        onDraft(d);
        if (box.current) box.current.open = false;
      }
      setMessage(tripMessage(d));
    } catch {
      setMessage("La lecture n’a pas fonctionné. Remplissez les champs ci-dessous.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <details ref={box} className="rounded-2xl border border-line bg-raised px-4">
        <summary className="flex min-h-14 cursor-pointer items-center font-medium">Écrire ou dicter mon trajet</summary>
        <div className="grid gap-3 pb-4">
          <label htmlFor="describe" className="text-sm font-medium text-muted">Votre trajet en une phrase</label>
          <textarea id="describe" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Demain à 14h30, de la gare de Nantes à La Baule, 2 personnes et 3 valises"
            className="w-full resize-y rounded-xl border border-line bg-raised p-3 text-base outline-none focus:border-brand" />
          <button type="button" disabled={busy || text.trim().length < 5} onClick={() => void read()} className={btn.secondary}>{busy ? "Lecture…" : "Remplir pour moi"}</button>
          <p className="text-xs text-muted">Pour dicter, utilisez le micro de votre clavier. Ce texte est lu sur votre appareil ; seules les adresses sont ensuite recherchées.</p>
        </div>
      </details>
      {message && <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm">{message}</p>}
    </div>
  );
}
