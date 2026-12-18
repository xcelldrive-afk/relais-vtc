"use server";

import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { setShowReviews } from "@/lib/reviews";

export async function showReviewsAction(show: boolean): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await setShowReviews(driverId, show);
  revalidatePath("/espace/avis");
}
