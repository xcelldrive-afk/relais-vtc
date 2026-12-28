import Link from "next/link";
import type { Crumb } from "@/lib/seo";

/** Fil d'Ariane visible : les mêmes noms et les mêmes adresses que dans les données structurées. */
export function Breadcrumbs({ items, className = "" }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Fil d’Ariane" className={`mx-auto w-full max-w-6xl px-5 pt-3 text-sm text-muted ${className}`}>
      <ol className="flex items-center gap-x-2 whitespace-nowrap max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap">
        {items.map((x, i) => (
          <li key={x.path} className="flex items-center gap-x-2">
            {i > 0 && <span aria-hidden="true">/</span>}
            {i === items.length - 1 ? <span aria-current="page" className="inline-flex min-h-11 items-center">{x.name}</span> : <Link href={x.path} className="inline-flex min-h-11 items-center hover:text-ink hover:underline">{x.name}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
