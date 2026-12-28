import Link from "next/link";
import { btn } from "@/components/ui";

/** Le chauffeur a une course et son bon n'est pas en règle : dit quoi manque, sans bloquer la course. */
export function OrderFormAlert({ missing, courseId }: { missing: readonly string[]; courseId?: string }) {
  if (missing.length === 0) return null;
  const list = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} et ${missing.at(-1)}` : missing[0];
  return (
    <section aria-labelledby="bon-incomplet" className="grid gap-3 rounded-2xl bg-accent-soft p-5">
      <div><h2 id="bon-incomplet" className="text-xl">Ton bon de commande est incomplet</h2><p className="mt-1">En cas de contrôle, il manque {list}.</p></div>
      <Link href={`/espace/en-regle${courseId ? `?course=${courseId}` : ""}`} className={`${btn.primary} sm:w-fit`}>Compléter</Link>
    </section>
  );
}
