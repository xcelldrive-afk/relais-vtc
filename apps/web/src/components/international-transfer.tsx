import Link from "next/link";
import type { Metadata } from "next";
import { INTERNATIONAL_TRANSFERS, TRANSFER_LANGUAGE_PATHS, TRANSFER_ALTERNATES, type TransferLanguage } from "@/lib/transfer-languages";
import { publicPage, publicOrigin, pageGraph, webPage, faqSchema } from "@/lib/seo";
import { isApproved } from "@/lib/local-content";
import { btn } from "@/components/ui";
import {JourneyRibbon} from "./journey-ribbon";
import {IconBadge,Chevron,type IconName} from "./icons";

export function internationalTransferMetadata(lang: TransferLanguage): Metadata {
  const c = INTERNATIONAL_TRANSFERS[lang], path = TRANSFER_LANGUAGE_PATHS[lang];
  const base = publicPage({title:c.title, description:c.description, path, exact:true, approved:isApproved(path)});
  return {...base, alternates:{canonical:path, languages:TRANSFER_ALTERNATES}, openGraph:{ ...base.openGraph, locale: lang === "en" ? "en_GB" : "es_ES", alternateLocale:["fr_FR", lang === "en" ? "es_ES" : "en_GB"] }};
}

export function TransferLanguages({ current = "fr" }: {current?: "fr" | TransferLanguage}) {
  return <nav aria-label="Languages / Idiomas / Langues" className="flex flex-wrap gap-2 text-sm">
    {(["fr","en","es"] as const).map(lang=><Link className={`rounded-full border border-line px-3 py-2 ${lang === current ? "bg-brand-soft font-semibold text-brand" : "bg-raised text-muted"}`} lang={lang} hrefLang={lang} href={TRANSFER_LANGUAGE_PATHS[lang]} key={lang} aria-current={lang === current ? "page" : undefined}>{({fr:"Français",en:"English",es:"Español"})[lang]}</Link>)}
  </nav>;
}

export function InternationalTransfer({ lang }: {lang: TransferLanguage}) {
  const c = INTERNATIONAL_TRANSFERS[lang], path = TRANSFER_LANGUAGE_PATHS[lang], origin = publicOrigin();
  const sources = [
    {href:"https://www.nantes.aeroport.fr/fr/acces-et-transports/navette-aeroport", label:"Nantes Atlantique (NTE)"},
    {href:"https://www.garesetconnexions.sncf/fr/gares-services/nantes/infos-pratiques", label:"SNCF Gares & Connexions"},
    {href:"https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/taxis-vtc-motos-pro-ce-quil-faut-savoir", label:"DGCCRF"},
  ];
  return <main className="epure mx-auto grid w-full max-w-4xl gap-10 px-5 pb-14 pt-8 sm:gap-14 sm:pt-12" lang={lang}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:pageGraph(origin,{...webPage(origin,{path,name:c.title,description:c.description,cites:sources.map(s=>s.href),checked:"2026-12-28",trail:false}),inLanguage:lang},faqSchema(c.faq))}} />
    <TransferLanguages current={lang}/>
    <header className="grid gap-5 rounded-3xl border border-line bg-raised p-6 sm:p-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Relais VTC · France</p>
      <h1 className="max-w-[22ch] text-balance text-4xl font-semibold leading-tight sm:text-6xl">{c.heading}</h1>
      <p className="max-w-2xl text-lg leading-relaxed text-muted">{c.lead}</p>
      <Link href="/reserver" className={btn.primary + " w-fit"}>{c.book}</Link>
      <p className="max-w-3xl text-sm leading-relaxed text-muted">{c.notice}</p>
      <JourneyRibbon from="airport" to="hotel" lang={lang}/>
    </header>
    <section className="grid gap-4">
      <h2 className="text-2xl">{c.nantes}</h2><p className="leading-relaxed text-muted">{c.nantesText}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {[{icon:"plane" as IconName,label:c.airport,href:"/reserver?depuis=aeroport-nantes-atlantique"},{icon:"train" as IconName,label:c.station,href:"/reserver?depuis=gare-de-nantes"},{icon:"hotel" as IconName,label:c.hotel,href:"/reserver?vers=aeroport-nantes-atlantique"}].map(x=><Link key={x.href} href={x.href} className="relais-visual-link grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-5 hover:border-brand/40 hover:bg-sunken"><IconBadge name={x.icon}/><span className="font-semibold">{x.label}</span><span className="flex items-center gap-1 text-sm font-medium text-brand">{c.book} <Chevron/></span></Link>)}
      </div>
      <Link href={TRANSFER_LANGUAGE_PATHS.fr} className="w-fit text-sm font-medium text-brand underline underline-offset-4">{c.find} (FR)</Link>
    </section>
    <section className="grid gap-4 border-t border-line pt-6"><h2 className="text-2xl">{c.checklist}</h2><ol className="grid list-decimal gap-3 pl-5 text-muted">{c.points.map(p=><li key={p}>{p}</li>)}</ol></section>
    <section className="grid gap-5 border-t border-line pt-6"><h2 className="text-2xl">{c.faqTitle}</h2>{c.faq.map(f=><div key={f.question} className="grid gap-2"><h3 className="font-semibold">{f.question}</h3><p className="leading-relaxed text-muted">{f.answer}</p></div>)}</section>
    <section className="grid gap-3 border-t border-line pt-6"><h2 className="text-xl">{c.sourcesTitle}</h2><ul className="grid gap-2">{sources.map(s=><li key={s.href}><a href={s.href} className="text-brand underline underline-offset-4">{s.label}</a></li>)}</ul></section>
  </main>;
}
