import "server-only";
import { headers } from "next/headers";
import { isDriverPilot } from "./pilot-config";

/** Adresse du site pour les liens envoyés hors de l'appli : NEXT_PUBLIC_SITE_URL, sinon l'hôte de la requête. */
export async function siteOrigin(): Promise<string> {
  if (isDriverPilot(process.env)) {
    // La Preview peut hériter du domaine public de production : ne jamais l'utiliser pour des données fictives.
    const deployment = process.env.VERCEL_URL?.trim().toLowerCase();
    if (deployment && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.vercel\.app$/.test(deployment) && process.env.VERCEL_ENV === "preview") {
      return `https://${deployment}`;
    }
    const h = await headers();
    const local = h.get("host") ?? "";
    if (!deployment && /^(localhost|127\.0\.0\.1):[0-9]{1,5}$/.test(local) && h.get("x-forwarded-proto") === "http") {
      return `http://${local}`;
    }
    throw new Error("Origine du pilote indisponible : vérifie la configuration Preview.");
  }
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}
