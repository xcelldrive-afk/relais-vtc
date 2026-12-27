"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { FormMessage } from "@/components/form";
import type { FormState } from "@/lib/form-state";
import { addPhotoAction, removePhotoAction, setMainPhotoAction } from "./photo-actions";

const MAX_SIDE = 1600;
const MAX_BYTES = 4 * 1024 * 1024;

/** Réduit la photo dans le navigateur (1600 px, JPEG) ; garde l'original s'il ne peut pas être lu et reste léger. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    if (blob) return blob;
  } catch {
    // Format non lu par ce navigateur : on tente l'original.
  }
  return file;
}

type Photo = { key: string; url: string | null };

export function VehiclePhotos({ photos, enabled, hasVehicle }: { photos: Photo[]; enabled: boolean; hasVehicle: boolean }) {
  const [state, add, adding] = useActionState(addPhotoAction, null);
  const [other, setOther] = useState<FormState>(null);
  const [busy, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [shrinking, setShrinking] = useState(false);
  const working = busy || shrinking || adding;

  if (!enabled) {
    return <p className="text-sm text-muted">L&apos;envoi de photos n&apos;est pas encore ouvert sur ce site.</p>;
  }
  if (!hasVehicle) {
    return <p className="text-sm text-muted">Renseigne d&apos;abord ton véhicule (marque et modèle) plus haut, puis enregistre.</p>;
  }

  const onPick = async (file: File | undefined) => {
    setLocalError(null);
    setOther(null);
    if (!file) return;
    setShrinking(true);
    const blob = await shrink(file);
    setShrinking(false);
    if (input.current) input.current.value = "";
    if (blob.size > MAX_BYTES) {
      setLocalError("Photo trop lourde, même réduite : 4 Mo au plus. Essaie une photo en JPEG.");
      return;
    }
    const fd = new FormData();
    fd.set("photo", blob, "photo.jpg");
    startTransition(() => add(fd));
  };

  return (
    <div className="flex flex-col gap-3">
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.key} className="flex flex-col gap-1 rounded-xl border border-line p-1">
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                <img src={p.url} alt={i === 0 ? "Photo principale du véhicule" : `Photo ${i + 1} du véhicule`} className="aspect-[4/3] w-full rounded-lg object-cover" />
              ) : (
                <div className="aspect-[4/3] w-full rounded-lg bg-sunken" />
              )}
              <div className="flex gap-1">
                {i === 0 ? (
                  <span className="flex min-h-11 grow items-center justify-center text-xs font-semibold text-brand">Principale</span>
                ) : (
                  <button type="button" disabled={working} className="min-h-11 grow rounded-lg text-xs font-semibold hover:bg-sunken"
                    onClick={() => startTransition(async () => setOther(await setMainPhotoAction(p.key)))}>
                    Mettre en premier
                  </button>
                )}
                <button type="button" disabled={working} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-sunken"
                  onClick={() => startTransition(async () => setOther(await removePhotoAction(p.key)))}>
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {photos.length < 6 && (
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-dashed border-line bg-raised px-4 font-semibold">
          {working ? "Envoi…" : "Ajouter une photo"}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/*" capture="environment" className="sr-only"
            disabled={working} onChange={(e) => void onPick(e.target.files?.[0])} />
        </label>
      )}
      <p className="text-xs text-muted">6 photos au plus. La première apparaît sur ta page de réservation et dans l&apos;annuaire. Évite que la plaque se lise.</p>
      {localError && <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm">{localError}</p>}
      <FormMessage state={other ?? state} />
    </div>
  );
}
