"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createFeed, revokeFeed } from "@/lib/calendar/feed";
import { feedUrl } from "@/lib/calendar/links";
import { driverIdOrRedirect } from "@/lib/driver-guard";

export type FeedFormState = { url?: string; error?: string } | null;

async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

/** Crée un lien (ou le remplace) ; il n'est montré qu'à ce moment-là. */
export async function createFeedAction(): Promise<FeedFormState> {
  const driverId = await driverIdOrRedirect();
  const token = await createFeed(driverId);
  revalidatePath("/espace/agenda");
  return { url: feedUrl(await siteOrigin(), token) };
}

export async function revokeFeedAction(): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await revokeFeed(driverId);
  revalidatePath("/espace/agenda");
}
