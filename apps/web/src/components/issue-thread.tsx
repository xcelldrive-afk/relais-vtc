import type { IssueMessage } from "@/lib/rides/issues";

const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

/** Échange autour d'un problème, du plus ancien au plus récent. `me` : la partie qui regarde, alignée à droite. */
export function IssueThread({ messages, me }: { messages: IssueMessage[]; me: "client" | "driver" | "xcell" }) {
  const name = (m: IssueMessage) => (m.author === "xcell" ? "Relais VTC" : m.author === "driver" ? m.company ?? "Chauffeur" : me === "client" ? "Vous" : "Client");
  return (
    <ol aria-label="Échange" className="grid gap-3">
      {messages.map((m, i) => (
        <li key={i} className={`grid max-w-[88%] gap-1 rounded-2xl p-3 ${m.author === me ? "justify-self-end bg-brand-soft" : "justify-self-start bg-sunken"}`}>
          <p className="text-xs text-muted">{name(m)}, {when(m.at)}</p>
          <p className="whitespace-pre-line break-words">{m.body}</p>
        </li>
      ))}
    </ol>
  );
}
