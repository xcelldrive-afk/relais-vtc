import Link from "next/link";
import { guidePath, type Guide } from "@/lib/guides";
import { glued } from "@/lib/plural";
import {Chevron,IconBadge,type IconName} from "./icons";

const GUIDE_ICONS:Record<string,IconName>={
 "taxi-aeroport":"plane","taxi-gare":"train","transfert-aeroport-booking":"hotel","bagages-vtc":"luggage","retard-vol-train":"clock","siege-enfant-vtc":"clients","vtc-7-personnes-van":"rides","prix-taxi":"wallet","prix-vtc-frais":"wallet","prix-uber":"wallet","vtc-longue-distance":"route","chauffeur-prive":"user","retrouver-son-chauffeur-aeroport":"pin","reserver-un-vtc":"calendar","taxi-pres-de-moi":"locate","taxi-ou-vtc":"rides","alternative-uber":"network","definition-vtc":"document",
};
export const guideIcon=(slug:string):IconName=>GUIDE_ICONS[slug]??"document";

/** Chaque lecture avec sa réponse en une phrase : utile même sans ouvrir la page. */
export function GuideList({ guides }: { guides: Guide[] }) {
  return (
    <ul className="grid gap-x-8 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
      {guides.map((g) => (
        <li key={g.slug} className="border-b border-line sm:border-hairline"><Link href={guidePath(g.slug)} className="relais-visual-link group flex min-w-0 items-start gap-3 py-5">
          <IconBadge name={guideIcon(g.slug)} size="sm"/><span className="grid min-w-0 flex-1 gap-1.5"><span className="flex items-center justify-between gap-2 font-medium group-hover:underline">{g.label}<Chevron /></span>
          <span className="text-sm leading-relaxed text-muted">{glued(g.answer.split(". ")[0]!.replace(/\.$/, ""))}.</span></span>
        </Link></li>
      ))}
    </ul>
  );
}

/** Trois lectures au plus, sous un petit titre. */
export function GuideLinks({ guides, title = "Avant de partir" }: { guides: Guide[]; title?: string }) {
  return <section aria-labelledby="guides" className="grid gap-4"><h2 id="guides" className="text-2xl">{title}</h2><GuideList guides={guides} /></section>;
}
