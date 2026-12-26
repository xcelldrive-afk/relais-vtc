import { sellerLines } from "@/lib/documents/letterhead";
import type { Paper } from "@/lib/documents/paper";

/** Aperçu fidèle du document : la feuille reste blanche dans les deux thèmes, comme une fois imprimée. */
export function PaperView({ p }: { p: Paper }) {
  const { lines, legal } = sellerLines(p.seller);
  const logo = p.logo && `data:${p.logo.type};base64,${Buffer.from(p.logo.bytes).toString("base64")}`;
  return (
    <article aria-label={`${p.title}${p.number ? ` ${p.number}` : ""}`} className="flex min-w-0 flex-col gap-6 rounded-2xl border border-line bg-white p-5 text-[#121a1c] sm:p-8">
      <header className="flex flex-wrap justify-between gap-6">
        <div className="min-w-0 max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- petite image lue en base, sans adresse publique */}
          {logo && <img src={logo} alt="" className="mb-3 max-h-16 max-w-40 object-contain" />}
          <p className="break-words text-lg font-semibold">{p.seller.name}</p>
          {lines.map((l) => <p key={l} className="break-words text-sm text-[#56626a]">{l}</p>)}
        </div>
        <div className="min-w-0 sm:text-right">
          <h2 className="text-2xl leading-tight">{p.title}</h2>
          {p.number && <p className="font-medium text-[#56626a]">N° {p.number}</p>}
          {p.warning && <p className="mt-1 text-sm font-semibold text-[#8a4a05]">{p.warning}</p>}
          <dl className="mt-2 grid gap-0.5 text-sm">
            {p.meta.map(([k, v]) => <div key={k} className="flex gap-2 sm:justify-end"><dt className="text-[#56626a]">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </div>
      </header>
      <section className="rounded-xl bg-[#f6f5f1] p-4">
        <p className="text-sm text-[#56626a]">{p.client.heading}</p>
        {p.client.lines.map((l, i) => <p key={l} className={`break-words ${i === 0 ? "font-semibold" : "text-sm"}`}>{l}</p>)}
      </section>
      <ul className="border-t border-[#121a1c]">
        {p.lines.map((l, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-[#dcdad3] py-3">
            <span className="whitespace-pre-line break-words">{l.label}</span>
            <span className="font-medium tabular-nums">{l.total}</span>
            <span className="text-sm text-[#56626a] tabular-nums">{l.qty} x {l.unitHt} HT, TVA {l.vat}</span>
          </li>
        ))}
      </ul>
      <dl className="grid gap-1.5 sm:ml-auto sm:w-72">
        {p.totals.map((t) => <div key={t.label} className={`flex items-baseline justify-between ${t.strong ? "border-t border-[#121a1c] pt-2" : "text-sm text-[#56626a]"}`}><dt className={t.strong ? "font-semibold" : ""}>{t.label}</dt><dd className={`tabular-nums ${t.strong ? "text-2xl font-semibold" : ""}`}>{t.value}</dd></div>)}
      </dl>
      {p.note && <p className="whitespace-pre-line break-words">{p.note}</p>}
      {p.payment.map((l) => <p key={l} className="break-words font-medium">{l}</p>)}
      {p.agreement && p.agreement !== "to_sign" && <p className="font-medium">{p.agreement.signed}</p>}
      <footer className="grid gap-1 text-xs text-[#56626a]">
        {p.mentions.map((l) => <p key={l}>{l}</p>)}
        <p className="mt-2 break-words border-t border-[#dcdad3] pt-2">{p.seller.footer && <>{p.seller.footer}<br /></>}{legal}</p>
      </footer>
    </article>
  );
}
