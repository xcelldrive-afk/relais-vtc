"use client";

import { useState } from "react";

export function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="min-h-11 rounded-xl border border-line bg-raised px-3 text-sm font-semibold"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
      {copied ? "Copié" : "Copier le texte"}
    </button>
  );
}
