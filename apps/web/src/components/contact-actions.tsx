import { normalizePhone, smsLink, whatsappLink } from "@relais/shared";

type Props = {
  title: string;
  phone: string | null;
  email: string | null;
  message?: string;
  emailLabel?: string;
  subject?: string;
};
type Channel = "call" | "sms" | "whatsapp" | "email";
type Action = { channel: Channel; label: string; href: string; external?: boolean };

function safeEmail(raw: string | null): string | null {
  const value = raw?.trim() ?? "";
  // Une adresse, jamais une liste de destinataires ou un en-tête mailto.
  if (value.length > 200 || !/^[a-z0-9.!#$%&'*+/=^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)) return null;
  const at = value.lastIndexOf("@");
  return `${encodeURIComponent(value.slice(0, at))}@${value.slice(at+1)}`;
}

function Icon({channel}: {channel: Channel}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
    {channel === "call" ? <path d="M5 3h4l2 5-2.5 2a13 13 0 0 0 5.5 5.5l2-2.5 5 2v4c0 1-1 2-2.5 2C9 20 4 15 3 5.5 3 4 4 3 5 3Z"/> :
      channel === "sms" ? <><path d="M20 5H4v12h4l4 4v-4h8V5Z"/><path d="M8 9h8M8 13h5"/></> :
      channel === "whatsapp" ? <><path d="M21 11.5a9 9 0 0 1-9 9c-1.6 0-3-.4-4.3-1L3 21l1.5-4.7A9 9 0 1 1 21 11.5Z"/><path d="m8 7 2 3-1 1a7 7 0 0 0 3 3l1-1 3 2c-1 2-3 2-6 0-3-3-4-6-2-8Z"/></> :
      <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>}
  </svg>;
}

/** N'ouvre qu'un client de communication au clic; aucune requête, API ou envoi automatique. */
export function ContactActions({ title, phone, email, message = "Bonjour, je vous contacte au sujet de votre transport avec Relais VTC.", emailLabel = "E-mail", subject = "Relais VTC" }: Props) {
  const normalized = phone ? normalizePhone(phone) : null;
  const address = safeEmail(email);
  const actions: Action[] = [];
  if (normalized) {
    actions.push(
      { channel: "call", label: "Appeler", href: `tel:${normalized}` },
      { channel: "sms", label: "SMS", href: smsLink(normalized, message) },
      { channel: "whatsapp", label: "WhatsApp", href: whatsappLink(normalized, message), external: true },
    );
  }
  if (address) actions.push({channel: "email", label: emailLabel, href: `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`});
  return <section className="grid gap-3">
    <h2 className="text-lg">{title}</h2>
    {actions.length ? <>
      <div className="grid auto-cols-fr grid-flow-col divide-x divide-hairline overflow-hidden rounded-2xl border border-line bg-raised">
        {actions.map(action => <a key={action.channel} href={action.href} target={action.external ? "_blank" : undefined} rel={action.external ? "noopener noreferrer" : undefined}
          className="relais-action flex min-h-18 min-w-0 flex-col items-center justify-center gap-1.5 px-1 py-3 text-center text-xs font-medium text-ink hover:bg-sunken">
          <span className="text-brand"><Icon channel={action.channel}/></span>{action.label}
        </a>)}
      </div>
      <p className="text-xs leading-relaxed text-muted">S’ouvre dans une autre application. Aucun message n’est envoyé automatiquement.</p>
    </> : <p className="rounded-xl bg-sunken p-3 text-sm text-muted">Aucune coordonnée valide disponible pour ce contact.</p>}
  </section>;
}
