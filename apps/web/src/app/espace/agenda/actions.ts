"use server";

import { revalidatePath } from "next/cache";
import { createFeed, revokeFeed } from "@/lib/calendar/feed";
import { feedUrl } from "@/lib/calendar/links";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { siteOrigin } from "@/lib/site-origin";

export type FeedFormState = { url?: string; error?: string } | null;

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
