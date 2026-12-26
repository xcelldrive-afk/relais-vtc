"use client";

/** Une reprise d'affichage n'est jamais présentée comme une reprise d'un envoi. */
export function RecoveryPanel({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid w-full max-w-xl gap-4 px-5 py-10" style={{ maxWidth: 576, margin: "0 auto", padding: "32px 20px", color: "#12181d", fontFamily: "system-ui, sans-serif" }}>
      <div role="alert" className="grid gap-3 rounded-3xl border border-line bg-raised p-5 sm:p-7" style={{ background: "#fff", border: "1px solid #d9d6ce", borderRadius: 24, padding: 24 }}>
        <span aria-hidden="true" className="grid size-11 place-items-center rounded-xl bg-accent-soft text-ink">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4m0 4h.01M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3z" /></svg>
        </span>
        <h1 className="font-display text-2xl font-bold" style={{ fontSize: 24, fontWeight: 700, margin: "8px 0" }}>Impossible d’afficher cette page</h1>
        <p className="text-sm text-muted" style={{ lineHeight: 1.5 }}>La vérification de votre session ou la lecture du dossier a pu être interrompue. Réessayez l’affichage dans un instant.</p>
        <p className="rounded-xl bg-accent-soft p-3 text-sm" style={{ background: "#fbeedd", borderRadius: 12, padding: 12, lineHeight: 1.5 }}>Si vous venez d’envoyer une demande ou un règlement de test, vérifiez d’abord son état dans votre espace avant de recommencer.</p>
        <button type="button" onClick={reset} className="min-h-12 rounded-xl bg-brand px-4 font-semibold text-brand-ink" style={{ minHeight: 48, border: 0, borderRadius: 12, background: "#0e6b66", color: "#fff", fontWeight: 700, width: "100%", cursor: "pointer", marginTop: 8 }}>Réessayer l’affichage</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Le fallback racine doit permettre une navigation complète même si le routeur client est en erreur. */}
        <a href="/" className="inline-flex min-h-11 items-center justify-center font-semibold text-brand underline" style={{ display: "flex", minHeight: 44, alignItems: "center", justifyContent: "center", color: "#0e6b66", textDecoration: "underline" }}>Revenir à l’accueil</a>
      </div>
    </main>
  );
}
