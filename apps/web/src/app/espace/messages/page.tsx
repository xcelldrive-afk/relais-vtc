import { MESSAGE_PLACEHOLDERS, MESSAGE_STEPS, type MessageLang } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getTemplates } from "@/lib/drivers/messages";
import { TemplateForm } from "./template-form";

export const metadata: Metadata = { title: "Mes messages" };

const LABELS = {
  confirm: "Confirmation", en_route: "Je suis en route", arrived: "Je suis sur place",
  late: "J'ai du retard", done: "Course terminée", unavailable: "Je ne suis pas disponible",
} as const;

async function Content({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const lang: MessageLang = (await searchParams).langue === "en" ? "en" : "fr";
  const templates = await getTemplates(id);
  const tab = (l: MessageLang) => `flex min-h-11 items-center rounded-lg px-4 font-semibold ${lang === l ? "bg-raised" : ""}`;
  return (
    <>
      <nav aria-label="Langue" className="flex gap-1 self-start rounded-xl bg-sunken p-1">
        <Link href="/espace/messages" aria-current={lang === "fr" ? "page" : undefined} className={tab("fr")}>Français</Link>
        <Link href="/espace/messages?langue=en" aria-current={lang === "en" ? "page" : undefined} className={tab("en")}>Anglais</Link>
      </nav>
      <details className="rounded-2xl border border-line bg-raised px-4 py-1 text-sm">
        <summary className="min-h-12 cursor-pointer content-center font-semibold">Repères à insérer dans tes messages</summary>
        <ul className="mb-3 mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
          {Object.entries(MESSAGE_PLACEHOLDERS).map(([k, v]) => (
            <li key={k}><code className="rounded bg-sunken px-1">{`{${k}}`}</code> : {v}</li>
          ))}
        </ul>
      </details>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      {MESSAGE_STEPS.map((step) => (
        <TemplateForm key={`${lang}-${step}`} lang={lang} step={step} label={LABELS[step]} custom={templates[lang][step] ?? null} />
      ))}
      </div>
    </>
  );
}

export default function MessagesPage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl lg:max-w-5xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes messages</h1>
      <p className="max-w-prose text-muted">Les messages que tu envoies à tes clients par WhatsApp ou SMS depuis une course. Écris-les à ta façon, en gardant le vouvoiement.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
