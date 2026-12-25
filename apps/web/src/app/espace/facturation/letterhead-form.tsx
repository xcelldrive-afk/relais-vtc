"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Field, FormMessage, keepInput, SubmitButton } from "@/components/form";
import { btn } from "@/components/ui";
import type { Letterhead } from "@/lib/documents/letterhead";
import type { FormState } from "@/lib/form-state";
import { removeLogoAction, saveLetterheadAction, saveLogoAction } from "./letterhead-actions";

const FORMS = [["EI", "Entreprise individuelle (EI, micro-entreprise)"], ["EURL", "EURL"], ["SARL", "SARL"], ["SASU", "SASU"], ["SAS", "SAS"]] as const;
const MAX = 200_000;

/** Réduit le logo dans le navigateur : PNG pour garder un fond transparent, JPEG s'il reste trop lourd. */
async function shrinkLogo(file: File): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  for (const side of [600, 420, 300]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const g = canvas.getContext("2d")!;
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (png && png.size <= MAX) return png;
    // Le JPEG n'a pas de transparence : fond blanc, comme la feuille.
    g.globalCompositeOperation = "destination-over";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    if (jpeg && jpeg.size <= MAX) return jpeg;
  }
  return null;
}

export function LogoPicker({ logo }: { logo: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>(null);
  const [busy, start] = useTransition();
  const pick = (file: File | undefined) => {
    if (!file) return;
    start(async () => {
      const blob = await shrinkLogo(file);
      if (input.current) input.current.value = "";
      if (!blob) return setState({ error: "Ce fichier n'est pas une image lisible. Essaie un logo en PNG ou en JPEG." });
      const form = new FormData();
      form.set("logo", blob, "logo");
      setState(await saveLogoAction(form));
    });
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        {/* Fond blanc dans les deux thèmes : le logo est vu comme sur la feuille. */}
        <div className="grid h-20 w-40 place-items-center overflow-hidden rounded-xl border border-line bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- petite image lue en base, sans adresse publique */}
          {logo ? <img src={logo} alt="Ton logo" className="max-h-full max-w-full object-contain" /> : <span className="text-sm text-neutral-600">Pas de logo</span>}
        </div>
        <label className={btn.secondary + " cursor-pointer focus-within:ring-2 focus-within:ring-brand"}>
          {busy ? "Envoi…" : logo ? "Changer le logo" : "Ajouter mon logo"}
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {logo && <button type="button" disabled={busy} className={btn.quiet} onClick={() => start(async () => setState(await removeLogoAction()))}>Retirer</button>}
      </div>
      <FormMessage state={state} />
    </div>
  );
}

export function LetterheadForm({ values }: { values: Letterhead }) {
  const [state, action] = useActionState(saveLetterheadAction, null);
  const [form, setForm] = useState<string>(values.legalForm ?? "");
  return (
    <form action={action} {...keepInput} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="legalForm" className="text-sm font-medium">Forme juridique</label>
        <select id="legalForm" name="legalForm" required value={form} onChange={(e) => setForm(e.target.value)} className="min-h-12 rounded-xl border border-line bg-raised px-3 text-base">
          <option value="" disabled>Choisis</option>
          {FORMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {form === "EI" && <Field label="Ton prénom et ton nom" name="ownerName" defaultValue={values.ownerName ?? ""} autoComplete="name" required hint="Obligatoires sur les factures d'un entrepreneur individuel, avec la mention EI." />}
      {form !== "" && form !== "EI" && <Field label="Capital social" name="capital" defaultValue={values.capital ?? ""} required maxLength={40} hint="Comme sur ton Kbis, par exemple 1 000 €." />}
      <Field label="RCS ou RNE (facultatif)" name="rcs" defaultValue={values.rcs ?? ""} maxLength={80} hint="Par exemple RCS et ta ville, suivi de ton numéro." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Téléphone" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={values.phone ?? ""} />
        <Field label="E-mail" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={values.email ?? ""} />
      </div>
      <Field label="Site internet (facultatif)" name="website" defaultValue={values.website ?? ""} maxLength={120} />
      <Field label="IBAN (facultatif)" name="iban" defaultValue={values.iban ?? ""} maxLength={42} hint="Imprimé sur tes devis et factures pour être payé par virement." />
      <Field label="Ligne en bas de page (facultatif)" name="footer" defaultValue={values.footer ?? ""} maxLength={300} hint="Par exemple ton assurance professionnelle." />
      <FormMessage state={state} />
      <SubmitButton pending="Enregistrement…">Enregistrer l’en-tête</SubmitButton>
    </form>
  );
}
