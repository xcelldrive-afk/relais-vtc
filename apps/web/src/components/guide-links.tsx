import Link from "next/link";
import { guidePath, type Guide } from "@/lib/guides";
import { Chevron } from "./icons";

/** Chaque lecture avec sa réponse en une phrase : utile même sans ouvrir la page. */
export function GuideList({ guides }: { guides: Guide[] }) {
  return (
    <ul className="grid gap-x-8 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
      {guides.map((g) => (
        <li key={g.slug} className="border-b border-line sm:border-hairline"><Link href={guidePath(g.slug)} className="group grid gap-1.5 py-5">
          <span className="flex items-center justify-between gap-2 font-medium group-hover:underline">{g.label}<Chevron /></span>
          <span className="text-sm leading-relaxed text-muted">{g.answer.split(". ")[0]!.replace(/\.$/, "")}.</span>
        </Link></li>
      ))}
    </ul>
  );
}

/** Trois lectures au plus, sous un petit titre. */
export function GuideLinks({ guides, title = "Avant de partir" }: { guides: Guide[]; title?: string }) {
  return <section aria-labelledby="guides" className="grid gap-4"><h2 id="guides" className="text-2xl">{title}</h2><GuideList guides={guides} /></section>;
}
