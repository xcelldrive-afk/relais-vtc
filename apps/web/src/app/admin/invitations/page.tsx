import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CopyLink } from "@/components/copy-link";
import { RelaisLoader } from "@/components/relais-mark";
import { btn, PageHead } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { inviteMessage, listInvites, type DriverInvite } from "@/lib/driver-invites";
import { siteOrigin } from "@/lib/site-origin";
import { CreateInvite, RevokeInvite } from "./forms";

export const metadata: Metadata = { title: "Inviter des chauffeurs", robots: { index: false } };

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
const stateOf = (i: DriverInvite) => i.revoked ? "Coupé" : i.used >= i.maxUses ? "Complet" : i.open ? `Jusqu’au ${day.format(i.expiresAt)}` : "Expiré";

function Card({ i, origin }: { i: DriverInvite; origin: string }) {
  const url = `${origin}/inscription?invitation=${i.token}`;
  return (
    <li className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="min-w-0 break-words text-lg">{i.label ?? "Lien d’invitation"}</h3>
        <span className="text-sm text-muted">{stateOf(i)}</span>
      </div>
      <p className="tabular-nums">{i.used} place{i.used > 1 ? "s" : ""} prise{i.used > 1 ? "s" : ""} sur {i.maxUses}</p>
      {i.open && <>
        <p className="break-all rounded-xl bg-sunken p-3 text-sm">{url}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(inviteMessage(url))}`} target="_blank" rel="noopener noreferrer" className={btn.primary}>Envoyer par WhatsApp</a>
          <CopyLink url={url} />
        </div>
        <RevokeInvite id={i.id} />
      </>}
    </li>
  );
}

/** Tout le contenu attend la vérification du rôle : rien ne s'affiche à un autre compte. */
async function Content() {
  await connection();
  const [all, origin] = await Promise.all([adminIdOrNotFound().then(listInvites), siteOrigin()]);
  return (
    <>
      <CreateInvite />
      <section aria-labelledby="liens" className="grid min-w-0 gap-3">
        <h2 id="liens" className="text-xl">Tes liens</h2>
        {all.length ? <ul className="grid min-w-0 gap-4">{all.map((i) => <Card key={i.id} i={i} origin={origin} />)}</ul>
          : <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucun lien pour l’instant.</p>}
      </section>
      <p className="text-sm text-muted">Un compte ne suffit pas pour rouler : contrôle la carte VTC et l’assurance dans <Link href="/admin/chauffeurs?statut=pending" className="font-semibold text-brand underline">Chauffeurs à vérifier</Link>.</p>
    </>
  );
}

export default function AdminInvitesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-6">
      <PageHead title="Inviter des chauffeurs" lead="Crée un lien et envoie-le à tes collègues. Chaque adresse e-mail prend une place." />
      <Suspense fallback={<RelaisLoader />}><Content /></Suspense>
    </main>
  );
}
