import "server-only";
import { headers } from "next/headers";

/** Adresse du site pour les liens envoyés hors de l'appli : NEXT_PUBLIC_SITE_URL, sinon l'hôte de la requête. */
export async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}
