import type { ReactNode } from "react";

const steps = ["Créer mon compte chauffeur", "Confirmer mon e-mail", "Compléter mon profil"];

export function OnboardingJourney({ children }: { children?: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-5 px-4 py-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:py-10">
      <section className="relais-reveal relais-reveal-next order-1 grid content-center gap-5 rounded-[2rem] border border-line bg-raised p-5 shadow-[0_24px_70px_-48px_rgba(18,62,60,0.65)] sm:p-10 lg:order-2" aria-labelledby="onboarding-title">
        <div className="flex items-center justify-between gap-2"><p className="text-xs font-bold tracking-widest uppercase text-brand">Bienvenue dans le réseau</p><span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">1 sur 3</span></div>
        <ol aria-label="Étapes de l’inscription" className="grid grid-cols-3 gap-2">
          {steps.map((step, index) => <li key={step} aria-current={index === 0 ? "step" : undefined} className="grid gap-2"><span aria-hidden="true" className={`h-1.5 rounded-full ${index === 0 ? "bg-brand" : "bg-sunken"}`} /><span className={`text-xs leading-tight ${index === 0 ? "font-bold text-brand" : "text-muted"}`}>{step}</span></li>)}
        </ol>
        <div><h1 id="onboarding-title" className="text-3xl font-bold leading-tight sm:text-4xl">Créer mon compte chauffeur</h1><p className="mt-3 text-sm leading-relaxed text-muted">Renseigne tes coordonnées. Tu recevras un code de confirmation par e-mail avant de compléter ton profil.</p></div>
        {children}
        <p className="border-t border-hairline pt-4 text-xs leading-relaxed text-muted">La validation du profil est nécessaire avant de pouvoir recevoir des demandes. Le pilote reste réservé aux essais fictifs.</p>
      </section>
      <section className="relais-reveal order-2 relative isolate overflow-hidden rounded-[2rem] bg-[#123e3c] p-7 text-white sm:p-10 lg:order-1" aria-labelledby="onboarding-benefits">
        <div aria-hidden="true" className="relais-orbit absolute -right-36 -top-32 -z-10 h-96 w-96 rounded-full bg-[#528f7f]/30 blur-3xl" />
        <p className="text-sm font-semibold tracking-widest text-[#c5e1d7] uppercase">Relais VTC · Espace pro</p>
        <h2 id="onboarding-benefits" className="mt-5 max-w-[13ch] text-4xl font-bold leading-[1.08] sm:text-5xl">Ton activité. Ton réseau. Tes règles.</h2>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#e2f0e9]">Un espace pour organiser tes courses, entretenir ta relation client et travailler avec des collègues de confiance.</p>
        <div aria-hidden="true" className="relative my-8 overflow-hidden rounded-[1.5rem] border border-white/15 bg-[#0e3331] p-3 sm:p-5">
          <svg viewBox="0 0 360 146" className="w-full" fill="none">
            <g stroke="#578079" strokeOpacity=".24" strokeWidth="1">
              <path d="M0 25H360M0 63H360M0 101H360M42 0V146M99 0V146M156 0V146M213 0V146M270 0V146M327 0V146" />
              <path d="M0 135L123 12M205 146L350 1M0 44L119 146M238 0L360 118" />
            </g>
            <path d="M35 113H93Q115 113 115 91V74Q115 50 139 50H216Q239 50 239 73V87Q239 107 260 107H316" stroke="#315956" strokeWidth="10" strokeLinecap="round" />
            <path className="relais-route-draw" pathLength="1" d="M35 113H93Q115 113 115 91V74Q115 50 139 50H216Q239 50 239 73V87Q239 107 260 107H316" stroke="#bce6ce" strokeWidth="3" strokeLinecap="round" />
            <circle cx="35" cy="113" r="10" fill="#123e3c" stroke="#bce6ce" strokeWidth="2" /><circle cx="35" cy="113" r="4" fill="#bce6ce" />
            <circle cx="316" cy="107" r="12" fill="#bce6ce" /><path d="M311 107l3 3 6-7" stroke="#123e3c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <g transform="translate(165 34)"><rect width="43" height="32" rx="10" fill="#f2f1e7"/><path d="M11 18l3-6h15l3 6v7H11z" fill="#21645e"/><path d="M14 18h15" stroke="#f2f1e7" strokeWidth="2"/><circle cx="15" cy="24" r="2" fill="#123e3c"/><circle cx="28" cy="24" r="2" fill="#123e3c"/></g>
          </svg>
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#c5e1d7]"><span>Ton client</span><span>Ton réseau</span><span>Son trajet</span></div>
        </div>
        <ul className="grid gap-3">
          {[
            ["01", "Tes clients restent les tiens", "Un répertoire dédié, des demandes rattachées à ton compte."],
            ["02", "Partage à ta façon", "Transmets une course à un collègue, avec ou sans commission."],
            ["03", "Suis ton activité", "Retrouve tes réservations, ton agenda et tes revenus prévus."],
          ].map(([number, title, description]) => (
            <li key={number} className="flex gap-3 rounded-2xl border border-white/15 bg-white/5 p-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#bce6ce] text-xs font-bold text-[#123e3c]">{number}</span>
              <div><h3 className="font-bold">{title}</h3><p className="mt-0.5 text-sm text-[#d2e8df]">{description}</p></div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
