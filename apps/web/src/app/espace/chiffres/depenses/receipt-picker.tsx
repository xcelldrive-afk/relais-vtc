"use client";

import { useRef, useState, useTransition } from "react";
import { FormMessage } from "@/components/form";
import { btn } from "@/components/ui";
import type { FormState } from "@/lib/form-state";
import { shrinkReceipt } from "@/lib/shrink-image";
import { attachReceiptAction, removeReceiptAction } from "./actions";

export const UNREADABLE = "Photo illisible. Reprends-la, ou choisis une image JPEG ou PNG.";

/** Appareil photo ou galerie, au choix du téléphone. */
export function ReceiptInput({ label, disabled, onPick }: { label: string; disabled?: boolean; onPick: (photo: Blob | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <label className={`${btn.secondary} cursor-pointer focus-within:ring-2 focus-within:ring-brand ${disabled ? "opacity-60" : ""}`}>
      {label}
      <input ref={input} type="file" accept="image/*" disabled={disabled} className="sr-only" onChange={async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const photo = await shrinkReceipt(file);
        if (input.current) input.current.value = "";
        onPick(photo);
      }} />
    </label>
  );
}

/** Ticket d'une dépense déjà notée : le voir, l'ajouter, le remplacer ou le retirer. */
export function ReceiptPanel({ id, has }: { id: string; has: boolean }) {
  const [state, setState] = useState<FormState>(null), [busy, start] = useTransition(), [version, setVersion] = useState(0);
  const src = `/espace/chiffres/depenses/ticket/${id}${version ? `?v=${version}` : ""}`;
  return (
    <div className="grid w-full gap-3">
      {has && <a href={src} target="_blank" rel="noopener" className="w-fit">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo privée, lue sous la session du chauffeur */}
        <img key={version} src={src} alt="Ticket de cette dépense, à ouvrir en grand" loading="lazy" className="max-h-64 rounded-xl border border-line bg-white object-contain" />
      </a>}
      <div className="flex flex-wrap gap-2">
        <ReceiptInput label={busy ? "Envoi…" : has ? "Remplacer le ticket" : "Ajouter le ticket"} disabled={busy} onPick={(photo) => {
          if (!photo) return setState({ error: UNREADABLE });
          const form = new FormData();
          form.set("ticket", photo, "ticket.jpg");
          start(async () => { const r = await attachReceiptAction(id, form); setState(r); if (r?.info) setVersion(Date.now()); });
        }} />
        {has && <button type="button" disabled={busy} className={btn.secondary} onClick={() => start(async () => { await removeReceiptAction(id); setState({ info: "Ticket retiré." }); })}>Retirer le ticket</button>}
      </div>
      <FormMessage state={state} />
    </div>
  );
}
