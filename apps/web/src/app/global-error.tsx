"use client";

import { RecoveryPanel } from "@/components/recovery-panel";

/** Le fallback racine ne publie ni l'erreur brute ni une promesse de signalement. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ background: "#f4f3ef", margin: 0 }}>
        <RecoveryPanel reset={reset} />
      </body>
    </html>
  );
}
