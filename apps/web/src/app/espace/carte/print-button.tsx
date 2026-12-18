"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
      Imprimer la planche (8 cartes)
    </button>
  );
}
