"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 32 }}>
        <h1>Un problème est survenu</h1>
        <p>L&apos;erreur a été signalée à l&apos;équipe. Vous pouvez recharger la page.</p>
      </body>
    </html>
  );
}
