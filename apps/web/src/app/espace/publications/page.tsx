import { socialPosts } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getBilling } from "@/lib/drivers/billing";
import { getProfile } from "@/lib/drivers/profile";
import { siteOrigin } from "@/lib/site-origin";
import { CopyText } from "./copy-text";

export const metadata: Metadata = { title: "Publications" };

const weekLabel = (iso: string) =>
  `Semaine du ${new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${iso}T00:00:00Z`))}`;

async function Posts() {
  await connection();
  const id = await driverIdOrRedirect();
  const [profile, billing, origin] = await Promise.all([getProfile(id), getBilling(id).catch(() => null), siteOrigin()]);
  if (!profile) return <p className="text-muted">Complète d&apos;abord ta fiche.</p>;
  const vehicle = billing?.make && billing.model ? `${billing.make} ${billing.model}` : null;
  const posts = socialPosts({ company: profile.companyName, city: profile.city, pageUrl: `${origin.replace(/\/+$/, "")}/${profile.slug}`, vehicle });
  return (
    <ol className="flex flex-col gap-3">
      {posts.map((p) => (
        <li key={p.weekOf} className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
          <p className="text-sm text-muted">{weekLabel(p.weekOf)}</p>
          <h2 className="font-semibold">{p.title}</h2>
          <p className="rounded-xl bg-sunken p-3 text-sm">{p.text}</p>
          <CopyText text={p.text} />
        </li>
      ))}
    </ol>
  );
}

export default function PublicationsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Publications</h1>
      <p className="text-muted">
        Une publication par semaine pour Facebook, Instagram, LinkedIn ou ta fiche Google, avec le lien de ta page. Copie-la, ajoute une
        photo de ta voiture si tu veux, et publie. Le calendrier avance tout seul chaque lundi.
      </p>
      <Suspense fallback={<RelaisLoader />}>
        <Posts />
      </Suspense>
    </main>
  );
}
