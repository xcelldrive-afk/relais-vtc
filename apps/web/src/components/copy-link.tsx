"use client";

import { useState } from "react";

/** Bouton « Copier le lien » (presse-papiers). */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold"
      onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true), () => setCopied(false))}>
      {copied ? "Lien copié" : "Copier le lien"}
    </button>
  );
}
