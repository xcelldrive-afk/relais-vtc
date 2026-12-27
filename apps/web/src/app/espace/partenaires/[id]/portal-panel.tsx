"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/form";
import { portalAction } from "./actions";
import { CopyLink } from "@/components/copy-link";

/** Espace partenaire : lien secret à lui envoyer ; renouveler ou fermer l'accès. */
export function PortalPanel({ partnerId, name, url, active }: { partnerId: string; name: string; url: string | null; active: boolean }) {
  const [state, action, pending] = useActionState(portalAction.bind(null, partnerId), null);
  const btn = "min-h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-60";
  return (
    <section aria-labelledby="espace" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <h2 id="espace" className="font-display text-lg font-bold">Son espace partenaire</h2>
      <p className="text-sm text-muted">
        {name} y voit ses courses du mois, la commission due et son relevé, sans le nom ni le téléphone de tes clients. Pas de compte à créer : c&apos;est un lien secret.
      </p>
      {url ? (
        <>
          <p className="break-all rounded-xl bg-sunken p-3 text-sm">{url}</p>
          {!active && <p className="text-sm text-ink">Partenaire désactivé : le lien ne montre rien tant qu&apos;il n&apos;est pas réactivé.</p>}
          <div className="flex flex-wrap gap-2">
            <CopyLink url={url} />
            <form action={action}>
              <input type="hidden" name="open" value="1" />
              <button type="submit" disabled={pending} className={`${btn} border border-line`}>Nouveau lien</button>
            </form>
            <form action={action}>
              <input type="hidden" name="open" value="0" />
              <button type="submit" disabled={pending} className={`${btn} border border-line text-ink`}>Fermer l&apos;accès</button>
            </form>
          </div>
        </>
      ) : (
        <form action={action}>
          <input type="hidden" name="open" value="1" />
          <button type="submit" disabled={pending} className={`${btn} w-full bg-brand font-bold text-brand-ink`}>Créer son lien d&apos;accès</button>
        </form>
      )}
      <FormMessage state={state} />
    </section>
  );
}
