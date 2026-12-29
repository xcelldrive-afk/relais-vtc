import Link from "next/link";
import { Chevron, IconBadge } from "./icons";
import type { InternalLink } from "@/lib/internal-links";
export function ContextualTransferLinks({title="Préparer votre arrivée en avion",links}:{title?:string;links:InternalLink[]}){
 if(!links.length)return null;
 return <section className="grid gap-3" aria-label={title}>
   <h2 className="text-2xl">{title}</h2>
   <p className="max-w-prose text-sm text-muted">Comparez les possibilités de transfert et les repères géographiques. La réservation dépend de la disponibilité réelle.</p>
   <ul className="grid gap-3 sm:grid-cols-2">{links.map(l=><li key={l.href}><Link className="relais-visual-link epure-ligne flex min-h-20 items-center gap-3 rounded-xl border border-line bg-raised p-4 hover:bg-sunken" href={l.href}><IconBadge name="plane" size="sm"/><span className="min-w-0 flex-1"><span className="block font-medium">{l.label}</span>{l.detail&&<span className="mt-1 block text-sm text-muted">{l.detail}</span>}</span><Chevron/></Link></li>)}</ul>
 </section>;
}
