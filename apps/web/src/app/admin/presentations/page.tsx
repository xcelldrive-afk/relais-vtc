import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { btn, PageHead } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { listIntros, type AdminIntro } from "@/lib/drivers/intro";
import { DecideForm } from "./decide-form";

export const metadata: Metadata = { title: "Présentations des chauffeurs", robots: { index: false } };

function Card({ i }: { i: AdminIntro }) {
  const text = i.waiting ? i.draft! : i.published!;
  return (
    <li className={`grid min-w-0 gap-3 rounded-2xl border bg-raised p-5 ${i.waiting ? "border-accent" : "border-line"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="break-words text-lg">{i.company}</h3><a href={`/${i.slug}`} target="_blank" rel="noopener noreferrer" className={btn.quiet}>Voir sa page</a></div>
      <p className="break-words leading-relaxed">{text}</p>
      {i.waiting && i.published && <details className="text-sm text-muted"><summary className="min-h-11 w-fit cursor-pointer content-center">Texte actuellement en ligne</summary><p className="break-words pb-2">{i.published}</p></details>}
      <DecideForm key={text} driverId={i.driverId} text={text} online={!i.waiting} />
    </li>
  );
}

async function List() {
  await connection();
  const all = await listIntros(await adminIdOrNotFound()), waiting = all.filter((i) => i.waiting), online = all.filter((i) => !i.waiting);
  return (
    <>
      <section aria-labelledby="relire" className="grid min-w-0 gap-3">
        <h2 id="relire" className="text-xl">À relire</h2>
        {waiting.length ? <ul className="grid min-w-0 gap-4">{waiting.map((i) => <Card key={i.driverId} i={i} />)}</ul> : <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Rien à relire.</p>}
      </section>
      {online.length > 0 && <section aria-labelledby="en-ligne" className="grid min-w-0 gap-3"><h2 id="en-ligne" className="text-xl">En ligne</h2><ul className="grid min-w-0 gap-4">{online.map((i) => <Card key={i.driverId} i={i} />)}</ul></section>}
    </>
  );
}

export default function AdminIntrosPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-6">
      <PageHead title="Présentations" lead="Publie un texte vrai et propre au chauffeur. Renvoie-le s’il contient un prix, un avis, une promesse invérifiable ou une donnée de santé." />
      <Suspense fallback={<RelaisLoader />}><List /></Suspense>
    </main>
  );
}
