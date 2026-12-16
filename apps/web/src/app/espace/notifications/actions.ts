"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { markAllRead, markRead } from "@/lib/notifications";

export async function markAllReadAction(): Promise<void> {
  await markAllRead(await driverIdOrRedirect());
  redirect("/espace/notifications");
}

export async function openNotificationAction(form: FormData): Promise<void> {
  const driverId = await driverIdOrRedirect();
  await markRead(driverId, field(form, "id"));
  const link = field(form, "link");
  // Liens internes seulement.
  redirect(link.startsWith("/") && !link.startsWith("//") ? link : "/espace/notifications");
}
