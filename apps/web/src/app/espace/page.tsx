import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser, NoDriverProfileError, NotSignedInError, requireDriverId } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Mon espace" };

type Driver = { slug: string; company_name: string; city: string | null; status: "pending" | "verified" | "suspended" };

async function Space() {
  await connection(); // page rendue à la demande : elle lit la session
  let id: string;
  try {
    id = await requireDriverId();
  } catch (e) {
    if (e instanceof NotSignedInError) redirect("/connexion");
    if (e instanceof NoDriverProfileError) redirect("/bienvenue");
    throw e;
  }
  const user = await getCurrentUser();
  const [rows] = await withUser(id, (sql) => [sql`SELECT slug, company_name, city, status FROM app.drivers WHERE id = ${id}`]);
  const driver = (rows as Driver[])[0]!;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Bonjour {user?.name.split(" ")[0]}</h1>
      {driver.status === "pending" && (
        <p className="rounded-2xl bg-accent-soft p-4 text-ink">Ta fiche est en cours de vérification par XCELL. Tu peux déjà préparer tes tarifs et ton véhicule.</p>
      )}
      {driver.status === "suspended" && (
        <p className="rounded-2xl bg-accent-soft p-4 text-ink">Ton compte est suspendu. Contacte XCELL pour en savoir plus.</p>
      )}
      <section className="flex flex-col gap-1 rounded-2xl bg-raised p-5">
        <p className="text-sm text-muted">Ta société</p>
        <p className="text-lg font-semibold">
          {driver.company_name}
          {driver.city ? ` · ${driver.city}` : ""}
        </p>
        <p className="text-sm text-muted">
          Ton lien public : <span className="font-semibold text-ink">/{driver.slug}</span>
        </p>
      </section>
      <form action={signOutAction}>
        <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-4 text-sm font-semibold text-ink hover:bg-sunken">
          Me déconnecter
        </button>
      </form>
    </main>
  );
}

export default function SpacePage() {
  return (
    <Suspense fallback={<p className="px-5 py-8 text-muted">Chargement…</p>}>
      <Space />
    </Suspense>
  );
}
